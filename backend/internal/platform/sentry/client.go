package sentry

import (
	"time"

	"github.com/getsentry/sentry-go"
)

func Init(dsn, environment string) {
	err := sentry.Init(sentry.ClientOptions{
		Dsn:         dsn,
		Environment: environment,
		TracesSampleRate: 0.1,
		AttachStacktrace: true,
	})
	if err != nil {
		panic(fmt.Sprintf("Sentry init failed: %v", err))
	}
}

func Flush(timeout time.Duration) {
	sentry.Flush(timeout)
}

func CaptureException(err error) {
	sentry.CaptureException(err)
}

func CaptureMessage(msg string) {
	sentry.CaptureMessage(msg)
}