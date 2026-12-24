<?php

namespace App\Tests\Design;

use App\Design\Catalogue;
use App\Design\DocumentValidator;
use App\Http\InvalidInput;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class DocumentValidatorTest extends TestCase
{
    private static function catalogue(): Catalogue
    {
        $data = \dirname(__DIR__, 2).'/data';

        return new Catalogue($data.'/catalogue.json', $data.'/templates.json');
    }

    private static function document(array $overrides = []): array
    {
        return $overrides + ['format' => 'poster', 'palette' => ['#ffffff', '#000000', '#FF0000', '#00ff00', '#0000ff'], 'elements' => []];
    }

    public function testEveryTemplateIsAValidDocument(): void
    {
        $validator = new DocumentValidator(self::catalogue());
        foreach (self::catalogue()->templates() as $template) {
            $clean = $validator->clean($template['document']);
            self::assertCount(\count($template['document']['elements']), $clean['elements'], $template['slug']);
        }
        $slugs = array_column(self::catalogue()->templates(), 'slug');
        self::assertSame($slugs, array_unique($slugs));
    }

    public function testNumbersAreClampedAndUnknownKeysDropped(): void
    {
        $clean = (new DocumentValidator(self::catalogue()))->clean(self::document(['elements' => [
            ['type' => 'shape', 'shape' => 'heart', 'x' => 1e9, 'w' => -5, 'fill' => 99, 'opacity' => 'x', 'evil' => '<script>'],
        ]]));
        $element = $clean['elements'][0];
        self::assertSame([4000.0, 4.0, 4, 1.0], [$element['x'], $element['w'], $element['fill'], $element['opacity']]);
        self::assertArrayNotHasKey('evil', $element);
        self::assertSame('#ff0000', $clean['palette'][2]);
    }

    public function testTextKeepsLineBreaksButLosesControlCharacters(): void
    {
        $clean = (new DocumentValidator(self::catalogue()))->clean(self::document(['elements' => [
            ['type' => 'text', 'font' => 'anton', 'text' => "One\nTwo\x07".str_repeat('é', 500), 'align' => 'sideways'],
        ]]));
        self::assertStringStartsWith("One\nTwoé", $clean['elements'][0]['text']);
        self::assertSame(DocumentValidator::MAX_TEXT, mb_strlen($clean['elements'][0]['text']));
        self::assertSame('left', $clean['elements'][0]['align']);
    }

    #[DataProvider('invalidDocuments')]
    public function testInvalidDocumentsAreRefused(mixed $document, string $field): void
    {
        try {
            (new DocumentValidator(self::catalogue()))->clean($document);
            self::fail('The document should have been refused.');
        } catch (InvalidInput $error) {
            self::assertArrayHasKey($field, $error->errors);
        }
    }

    public static function invalidDocuments(): iterable
    {
        yield 'not an object' => ['nope', 'document'];
        yield 'unknown format' => [self::document(['format' => 'billboard']), 'format'];
        yield 'format of the wrong type' => [self::document(['format' => ['poster']]), 'format'];
        yield 'four colours' => [self::document(['palette' => ['#ffffff', '#000000', '#ff0000', '#00ff00']]), 'palette'];
        yield 'css in a colour' => [self::document(['palette' => ['#ffffff', '#000000', 'url(x)', '#00ff00', '#0000ff']]), 'palette'];
        yield 'unknown shape' => [self::document(['elements' => [['type' => 'shape', 'shape' => 'iframe']]]), 'elements'];
        yield 'unknown font' => [self::document(['elements' => [['type' => 'text', 'font' => 'comic', 'text' => 'a']]]), 'elements'];
        yield 'unknown type' => [self::document(['elements' => [['type' => 'video']]]), 'elements'];
        yield 'too many elements' => [self::document(['elements' => array_fill(0, 81, ['type' => 'shape', 'shape' => 'rect'])]), 'elements'];
    }
}
