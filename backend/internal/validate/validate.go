package validate

import (
	"fmt"
	"strings"
	"unicode"
	"unicode/utf8"
)

// IsBlank also catches invisible characters such as zero-width spaces.
func IsBlank(s string) bool {
	return !strings.ContainsFunc(s, func(r rune) bool { return unicode.IsGraphic(r) && !unicode.IsSpace(r) })
}

func Name(value, label string) string {
	switch {
	case IsBlank(value):
		return label + " is required."
	case utf8.RuneCountInString(value) > 100:
		return label + " must be 100 characters or fewer."
	case strings.ContainsFunc(value, unicode.IsControl):
		return label + " contains invalid characters."
	}
	return ""
}

func Text(value, label string, limit int) string {
	switch {
	case utf8.RuneCountInString(value) > limit:
		return fmt.Sprintf("%s must be %d characters or fewer.", label, limit)
	case strings.ContainsFunc(value, func(r rune) bool { return unicode.IsControl(r) && !strings.ContainsRune("\n\r\t", r) }):
		return label + " contains invalid characters."
	}
	return ""
}
