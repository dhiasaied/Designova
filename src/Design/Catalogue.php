<?php

namespace App\Design;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/** Reads the formats, fonts, shapes, palettes and templates the studio works with. */
final class Catalogue
{
    private ?array $data = null;

    public function __construct(
        #[Autowire('%kernel.project_dir%/data/catalogue.json')]
        private readonly string $catalogueFile,
        #[Autowire('%kernel.project_dir%/data/templates.json')]
        private readonly string $templatesFile,
    ) {
    }

    /** @return array{formats: array, fonts: array, shapes: list<string>, palettes: list<array>, templates: list<array>} */
    public function all(): array
    {
        return $this->data ??= self::read($this->catalogueFile) + ['templates' => self::read($this->templatesFile)];
    }

    /** @return list<array> */
    public function templates(): array
    {
        return $this->all()['templates'];
    }

    public function template(string $slug): ?array
    {
        foreach ($this->templates() as $template) {
            if ($template['slug'] === $slug) {
                return $template;
            }
        }

        return null;
    }

    private static function read(string $file): array
    {
        return json_decode((string) file_get_contents($file), true, 16, \JSON_THROW_ON_ERROR);
    }
}
