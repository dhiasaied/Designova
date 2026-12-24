<?php

namespace App\Design;

use App\Http\InvalidInput;

/**
 * Turns untrusted JSON into a clean design document. Only known keys survive,
 * every number is clamped, so whatever is stored can be drawn safely.
 */
final class DocumentValidator
{
    public const MAX_ELEMENTS = 80;
    public const MAX_TEXT = 400;
    public const PALETTE_SIZE = 5;

    public function __construct(private readonly Catalogue $catalogue)
    {
    }

    public function clean(mixed $input): array
    {
        if (!\is_array($input)) {
            throw new InvalidInput(['document' => 'The design is missing.']);
        }
        $catalogue = $this->catalogue->all();
        $format = $input['format'] ?? null;
        if (!\is_string($format) || !isset($catalogue['formats'][$format])) {
            throw new InvalidInput(['format' => 'Pick one of the available formats.']);
        }
        $elements = $input['elements'] ?? null;
        if (!\is_array($elements) || !array_is_list($elements)) {
            throw new InvalidInput(['elements' => 'The design has no list of elements.']);
        }
        if (\count($elements) > self::MAX_ELEMENTS) {
            throw new InvalidInput(['elements' => \sprintf('A design can hold up to %d elements.', self::MAX_ELEMENTS)]);
        }

        return [
            'format' => $format,
            'palette' => $this->palette($input['palette'] ?? null),
            'elements' => array_map(fn (mixed $element): array => $this->element($element, $catalogue), $elements),
        ];
    }

    /** @return list<string> */
    private function palette(mixed $palette): array
    {
        if (!\is_array($palette) || !array_is_list($palette) || self::PALETTE_SIZE !== \count($palette)) {
            throw new InvalidInput(['palette' => 'A palette has exactly five colours.']);
        }
        foreach ($palette as $colour) {
            if (!\is_string($colour) || !preg_match('/^#[0-9a-f]{6}$/iD', $colour)) {
                throw new InvalidInput(['palette' => 'Colours are written like #1a2b3c.']);
            }
        }

        return array_map(strtolower(...), $palette);
    }

    private function element(mixed $element, array $catalogue): array
    {
        if (!\is_array($element)) {
            throw new InvalidInput(['elements' => 'One of the elements cannot be read.']);
        }
        $clean = [
            'type' => $element['type'] ?? null,
            'x' => self::number($element, 'x', -4000, 4000, 0),
            'y' => self::number($element, 'y', -4000, 4000, 0),
            'w' => self::number($element, 'w', 4, 6000, 200),
            'rotation' => self::number($element, 'rotation', -360, 360, 0),
            'opacity' => self::number($element, 'opacity', 0.05, 1, 1),
            'fill' => (int) self::number($element, 'fill', 0, self::PALETTE_SIZE - 1, 1),
        ];

        if ('shape' === $clean['type']) {
            $shape = $element['shape'] ?? null;
            if (!\in_array($shape, $catalogue['shapes'], true)) {
                throw new InvalidInput(['elements' => 'One of the shapes is unknown.']);
            }

            return $clean + [
                'shape' => $shape,
                'h' => self::number($element, 'h', 4, 6000, 200),
                'bleed' => true === ($element['bleed'] ?? false),
            ];
        }

        if ('text' === $clean['type']) {
            $font = $element['font'] ?? null;
            $text = $element['text'] ?? null;
            if (!\is_string($font) || !isset($catalogue['fonts'][$font])) {
                throw new InvalidInput(['elements' => 'One of the fonts is unknown.']);
            }
            if (!\is_string($text) || !mb_check_encoding($text, 'UTF-8')) {
                throw new InvalidInput(['elements' => 'One of the texts cannot be read.']);
            }
            $align = $element['align'] ?? 'left';

            return $clean + [
                // Keep line breaks, drop every other control character.
                'text' => mb_substr((string) preg_replace('/[^\P{C}\n]/u', '', $text), 0, self::MAX_TEXT),
                'font' => $font,
                'size' => self::number($element, 'size', 8, 1200, 60),
                'weight' => (int) self::number($element, 'weight', 100, 900, 400),
                'align' => \in_array($align, ['left', 'center', 'right'], true) ? $align : 'left',
                'line' => self::number($element, 'line', 0.6, 2.5, 1.1),
                'track' => self::number($element, 'track', -0.2, 1, 0),
            ];
        }

        throw new InvalidInput(['elements' => 'One of the elements has an unknown type.']);
    }

    private static function number(array $data, string $key, float $min, float $max, float $default): float
    {
        $value = $data[$key] ?? $default;
        if (!\is_int($value) && !\is_float($value)) {
            $value = $default;
        }

        return round(max($min, min($max, (float) $value)), 3);
    }
}
