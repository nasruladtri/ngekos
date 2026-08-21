package auth

import (
	"context"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/lestrrat-go/jwx/v2/jwa"
	"github.com/lestrrat-go/jwx/v2/jwk"
	"github.com/rs/zerolog/log"
)

var (
	keySet    jwk.Set
	keySetMu  sync.RWMutex
	keySetExp time.Time
)

const keySetTTL = 24 * time.Hour

// JWKSURL returns the JWKS endpoint for Supabase
func JWKSURL(supabaseURL string) string {
	return strings.TrimSuffix(supabaseURL, "/") + "/auth/v1/jwks"
}

// GetKeySet fetches and caches JWKS
func GetKeySet(ctx context.Context, url string) (jwk.Set, error) {
	keySetMu.RLock()
	if keySet != nil && time.Now().Before(keySetExp) {
		keySetMu.RUnlock()
		return keySet, nil
	}
	keySetMu.RUnlock()

	keySetMu.Lock()
	defer keySetMu.Unlock()

	if keySet != nil && time.Now().Before(keySetExp) {
		return keySet, nil
	}

	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	set, err := jwk.Fetch(ctx, url)
	if err != nil {
		if keySet != nil {
			log.Warn().Err(err).Msg("JWKS fetch failed, using stale cache")
			return keySet, nil
		}
		return nil, err
	}

	keySet = set
	keySetExp = time.Now().Add(keySetTTL)
	return keySet, nil
}

// RequireAuth validates JWT and sets user_id in context
func RequireAuth(jwtSecret, supabaseURL string) gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": "Unauthorized",
				"code":  "AUTH_001",
			})
			return
		}

		tokenString := strings.TrimPrefix(authHeader, "Bearer ")
		if tokenString == authHeader {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": "Invalid token format",
				"code":  "AUTH_002",
			})
			return
		}

		// Parse and validate
		keySet, err := GetKeySet(c.Request.Context(), JWKSURL(supabaseURL))
		if err != nil {
			log.Error().Err(err).Msg("JWKS fetch failed")
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": "Auth service unavailable",
				"code":  "AUTH_003",
			})
			return
		}

		token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
			if _, ok := token.Method.(*jwt.SigningMethodRSA); !ok {
				return nil, jwt.ErrSignatureInvalid
			}
			kid, ok := token.Header["kid"].(string)
			if !ok {
				return nil, jwt.ErrInvalidKey
			}
			key, found := keySet.LookupKeyID(kid)
			if !found {
				return nil, jwt.ErrKeyNotFound
			}
			var pubKey interface{}
			if err := key.Raw(&pubKey); err != nil {
				return nil, err
			}
			return pubKey, nil
		})

		if err != nil || !token.Valid {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": "Invalid token",
				"code":  "AUTH_004",
			})
			return
		}

		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": "Invalid claims",
				"code":  "AUTH_005",
			})
			return
		}

		// Extract user_id (sub claim)
		userID, ok := claims["sub"].(string)
		if !ok || userID == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": "Missing user ID",
				"code":  "AUTH_006",
			})
			return
		}

		c.Set("user_id", userID)
		c.Set("claims", claims)
		c.Next()
	}
}

// RequireServiceKey validates service-to-service auth
func RequireServiceKey(serviceKey string) gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		expected := "Bearer " + serviceKey

		if authHeader != expected {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": "Invalid service key",
				"code":  "AUTH_SERVICE_001",
			})
			return
		}
		c.Next()
	}
}