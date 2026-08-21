package auth

import (
	"context"
	"crypto/rsa"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/rs/zerolog/log"
)

type JWKS struct {
	Keys []JWK `json:"keys"`
}

type JWK struct {
	Kty string `json:"kty"`
	Kid string `json:"kid"`
	Use string `json:"use"`
	N   string `json:"n"`
	E   string `json:"e"`
}

type Claims struct {
	jwt.RegisteredClaims
	Email     string `json:"email"`
	Phone     string `json:"phone"`
	AppMeta   map[string]interface{} `json:"app_metadata"`
	UserMeta  map[string]interface{} `json:"user_metadata"`
	Role      string `json:"role"`
	AAL       string `json:"aal"`
	SessionID string `json:"session_id"`
}

var (
	jwksCache *JWKS
	cacheMu   sync.RWMutex
	cacheTime time.Time
)

const jwksTTL = 24 * time.Hour

// ValidateJWT validates a Supabase JWT using JWKS
func ValidateJWT(tokenString string, jwksURL string) (*Claims, error) {
	token, err := jwt.ParseWithClaims(tokenString, &Claims{}, func(token *jwt.Token) (interface{}, error) {
		// Verify signing method
		if _, ok := token.Method.(*jwt.SigningMethodRSA); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}

		// Get kid from header
		kid, ok := token.Header["kid"].(string)
		if !ok {
			return nil, fmt.Errorf("missing kid in token header")
		}

		// Get public key from JWKS
		jwks, err := getJWKS(jwksURL)
		if err != nil {
			return nil, err
		}

		for _, key := range jwks.Keys {
			if key.Kid == kid {
				return parseRSAPublicKey(key)
			}
		}
		return nil, fmt.Errorf("key not found: %s", kid)
	})

	if err != nil {
		return nil, err
	}

	if claims, ok := token.Claims.(*Claims); ok && token.Valid {
		// Verify standard claims
		if err := claims.Valid(); err != nil {
			return nil, err
		}
		return claims, nil
	}

	return nil, fmt.Errorf("invalid token")
}

func getJWKS(jwksURL string) (*JWKS, error) {
	cacheMu.RLock()
	if jwksCache != nil && time.Since(cacheTime) < jwksTTL {
		cacheMu.RUnlock()
		return jwksCache, nil
	}
	cacheMu.RUnlock()

	cacheMu.Lock()
	defer cacheMu.Unlock()

	// Double-check after lock
	if jwksCache != nil && time.Since(cacheTime) < jwksTTL {
		return jwksCache, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	req, _ := http.NewRequestWithContext(ctx, "GET", jwksURL, nil)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		// Return stale cache if available
		if jwksCache != nil {
			log.Warn().Err(err).Msg("JWKS fetch failed, using stale cache")
			return jwksCache, nil
		}
		return nil, fmt.Errorf("fetch JWKS: %w", err)
	}
	defer resp.Body.Close()

	var jwks JWKS
	if err := json.NewDecoder(resp.Body).Decode(&jwks); err != nil {
		return nil, fmt.Errorf("decode JWKS: %w", err)
	}

	jwksCache = &jwks
	cacheTime = time.Now()
	return &jwks, nil
}

func parseRSAPublicKey(jwk JWK) (*rsa.PublicKey, error) {
	// Simple implementation - in production use github.com/lestrrat-go/jwx
	// This is a minimal RSA key parser for Supabase JWKS
	return nil, fmt.Errorf("RSA key parsing not implemented - use github.com/lestrrat-go/jwx")
}