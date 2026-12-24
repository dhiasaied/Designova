<?php

namespace App\Design;

use App\Http\InvalidInput;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * One JSON file per design, outside the web root. Ownership is an empty marker
 * file named after the design inside a folder named after the hashed visitor key.
 */
final class DesignStore
{
    public function __construct(
        #[Autowire('%kernel.project_dir%/var/storage/%kernel.environment%')]
        private readonly string $directory,
        #[Autowire('%app.max_designs%')]
        private readonly int $maxDesigns,
    ) {
    }

    public function create(string $visitor, string $name, array $document): array
    {
        if (\count($this->ids($visitor)) >= $this->maxDesigns) {
            throw new InvalidInput(['designs' => \sprintf('You can keep %d designs. Delete one to save another.', $this->maxDesigns)]);
        }
        $id = bin2hex(random_bytes(8));
        $design = $this->write($id, $name, $document);
        $this->put($this->marker($visitor, $id), '');

        return $design;
    }

    public function update(string $id, string $name, array $document): array
    {
        return $this->write($id, $name, $document);
    }

    public function delete(string $visitor, string $id): void
    {
        @unlink($this->file($id));
        @unlink($this->marker($visitor, $id));
    }

    public function find(string $id): ?array
    {
        $file = $this->file($id);

        return is_file($file) ? json_decode((string) file_get_contents($file), true, 16, \JSON_THROW_ON_ERROR) : null;
    }

    public function owns(string $visitor, string $id): bool
    {
        return is_file($this->marker($visitor, $id)) && is_file($this->file($id));
    }

    /** @return list<array> newest first */
    public function ownedBy(string $visitor): array
    {
        $designs = array_values(array_filter(array_map($this->find(...), $this->ids($visitor))));
        usort($designs, static fn (array $a, array $b): int => $b['updatedAt'] <=> $a['updatedAt']);

        return $designs;
    }

    /** @return list<string> */
    private function ids(string $visitor): array
    {
        return array_map('basename', glob($this->ownerDirectory($visitor).'/*') ?: []);
    }

    private function write(string $id, string $name, array $document): array
    {
        $design = ['id' => $id, 'name' => $name, 'updatedAt' => time(), 'document' => $document];
        // PRESERVE_ZERO_FRACTION is left out on purpose: 12.0 is stored as 12.
        $this->put($this->file($id), json_encode($design, \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_UNICODE));

        return $design;
    }

    private function put(string $file, string $contents): void
    {
        $directory = \dirname($file);
        if (!is_dir($directory) && !@mkdir($directory, 0o770, true) && !is_dir($directory)) {
            throw new \RuntimeException('The storage directory cannot be created.');
        }
        if (false === file_put_contents($file, $contents, \LOCK_EX)) {
            throw new \RuntimeException('The design cannot be saved.');
        }
    }

    private function file(string $id): string
    {
        return $this->directory.'/designs/'.self::id($id).'.json';
    }

    private function marker(string $visitor, string $id): string
    {
        return $this->ownerDirectory($visitor).'/'.self::id($id);
    }

    private function ownerDirectory(string $visitor): string
    {
        return $this->directory.'/owners/'.hash('sha256', $visitor);
    }

    private static function id(string $id): string
    {
        if (!preg_match('/^[0-9a-f]{16}$/D', $id)) {
            throw new \InvalidArgumentException('Not a design id.');
        }

        return $id;
    }
}
