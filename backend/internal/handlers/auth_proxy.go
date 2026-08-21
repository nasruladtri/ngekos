package handlers

import (
	"net/http"
	"net/http/httputil"
	"net/url"

	"github.com/gin-gonic/gin"
	"github.com/nasruladtri/ngekos/backend/internal/platform/supabase"
)

func RegisterProxy(supabaseClient *supabase.Client) gin.HandlerFunc {
	target, _ := url.Parse(supabaseClient.BaseURL())
	proxy := httputil.NewSingleHostReverseProxy(target)

	return func(c *gin.Context) {
		// Forward to Supabase Auth
		c.Request.URL.Path = "/auth/v1/signup"
		proxy.ServeHTTP(c.Writer, c.Request)
	}
}

func LoginProxy(supabaseClient *supabase.Client) gin.HandlerFunc {
	target, _ := url.Parse(supabaseClient.BaseURL())
	proxy := httputil.NewSingleHostReverseProxy(target)

	return func(c *gin.Context) {
		c.Request.URL.Path = "/auth/v1/token?grant_type=password"
		proxy.ServeHTTP(c.Writer, c.Request)
	}
}

func RefreshProxy(supabaseClient *supabase.Client) gin.HandlerFunc {
	target, _ := url.Parse(supabaseClient.BaseURL())
	proxy := httputil.NewSingleHostReverseProxy(target)

	return func(c *gin.Context) {
		c.Request.URL.Path = "/auth/v1/token?grant_type=refresh_token"
		proxy.ServeHTTP(c.Writer, c.Request)
	}
}