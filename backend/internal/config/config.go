package config

import (
	"github.com/spf13/viper"
)

type Config struct {
	Port                string `mapstructure:"PORT"`
	SupabaseURL         string `mapstructure:"SUPABASE_URL"`
	SupabaseServiceKey  string `mapstructure:"SUPABASE_SERVICE_KEY"`
	SupabaseAnonKey     string `mapstructure:"SUPABASE_ANON_KEY"`
	JWTSecret           string `mapstructure:"JWT_SECRET"`
	RedisURL            string `mapstructure:"REDIS_URL"`
	SentryDSN           string `mapstructure:"SENTRY_DSN"`
	GinMode             string `mapstructure:"GIN_MODE"`
	CorsOrigin          string `mapstructure:"CORS_ORIGIN"`
	FrontendURL         string `mapstructure:"FRONTEND_URL"`
	BackendURL          string `mapstructure:"BACKEND_URL"`
}

func Load() *Config {
	v := viper.New()

	// Defaults
	v.SetDefault("PORT", "3000")
	v.SetDefault("GIN_MODE", "release")
	v.SetDefault("CORS_ORIGIN", "*")

	// Env
	v.AutomaticEnv()

	// Config file (optional)
	v.SetConfigName("config")
	v.SetConfigType("yaml")
	v.AddConfigPath(".")
	v.AddConfigPath("./config")
	v.AddConfigPath("/etc/ngekos")
	_ = v.ReadInConfig()

	var cfg Config
	if err := v.Unmarshal(&cfg); err != nil {
		panic("config unmarshal: " + err.Error())
	}

	return &cfg
}