<?php

namespace App\Tests\Controller;

use App\Http\Visitor;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\Filesystem\Filesystem;

final class DesignApiTest extends WebTestCase
{
    private const DOCUMENT = [
        'format' => 'square',
        'palette' => ['#ffffff', '#000000', '#ff0000', '#00ff00', '#0000ff'],
        'elements' => [['type' => 'text', 'text' => 'Hello </script>', 'font' => 'onest', 'size' => 80, 'x' => 10, 'y' => 20, 'w' => 500, 'fill' => 1]],
    ];

    protected function setUp(): void
    {
        self::clear();
    }

    protected function tearDown(): void
    {
        parent::tearDown();
        self::clear();
    }

    private static function clear(): void
    {
        (new Filesystem())->remove(\dirname(__DIR__, 2).'/var/storage/test');
    }

    private static function send(KernelBrowser $client, string $method, string $url, array $body): array
    {
        $client->jsonRequest($method, $url, $body);

        return json_decode((string) $client->getResponse()->getContent(), true) ?? [];
    }

    public function testADesignCanBeSavedChangedListedAndDeletedByItsOwner(): void
    {
        $client = static::createClient();
        $design = self::send($client, 'POST', '/api/designs', ['name' => ' My  card ', 'document' => self::DOCUMENT]);
        self::assertResponseStatusCodeSame(201);
        self::assertSame('My card', $design['name']);
        $cookie = $client->getCookieJar()->get(Visitor::COOKIE);
        self::assertTrue($cookie->isHttpOnly());

        self::send($client, 'PUT', '/api/designs/'.$design['id'], ['name' => 'Second', 'document' => ['format' => 'slide'] + self::DOCUMENT]);
        self::assertResponseIsSuccessful();
        $client->request('GET', '/api/designs');
        $list = json_decode((string) $client->getResponse()->getContent(), true)['designs'];
        self::assertSame([['Second', 'slide']], array_map(static fn (array $d): array => [$d['name'], $d['document']['format']], $list));

        $crawler = $client->request('GET', '/studio/'.$design['id']);
        $open = json_decode($crawler->filter('#design')->text(null, false), true);
        self::assertSame($design['id'], $open['id']);
        self::assertSame('Hello </script>', $open['document']['elements'][0]['text']);

        $client->request('DELETE', '/api/designs/'.$design['id']);
        self::assertResponseStatusCodeSame(204);
        $client->request('GET', '/studio/'.$design['id']);
        self::assertResponseStatusCodeSame(404);
    }

    public function testStrangersGetACopyAndCannotChangeTheOriginal(): void
    {
        $client = static::createClient();
        $design = self::send($client, 'POST', '/api/designs', ['name' => 'Mine', 'document' => self::DOCUMENT]);
        $client->getCookieJar()->clear();

        $crawler = $client->request('GET', '/studio/'.$design['id']);
        $open = json_decode($crawler->filter('#design')->text(null, false), true);
        self::assertNull($open['id']);
        self::assertSame('Copy of Mine', $open['name']);
        self::send($client, 'PUT', '/api/designs/'.$design['id'], ['name' => 'Stolen', 'document' => self::DOCUMENT]);
        self::assertResponseStatusCodeSame(404);
        $client->request('DELETE', '/api/designs/'.$design['id']);
        self::assertResponseStatusCodeSame(404);
        $client->request('GET', '/api/designs');
        self::assertSame('{"designs":[]}', $client->getResponse()->getContent());
    }

    public function testBadRequestsGetReadableErrors(): void
    {
        $client = static::createClient();
        $client->request('POST', '/api/designs', ['name' => 'form post']);
        self::assertResponseStatusCodeSame(422);
        $errors = self::send($client, 'POST', '/api/designs', ['document' => ['format' => 'nope'] + self::DOCUMENT]);
        self::assertResponseStatusCodeSame(422);
        self::assertSame('Pick one of the available formats.', $errors['errors']['format']);
        $client->request('POST', '/api/designs', server: ['CONTENT_TYPE' => 'application/json'], content: str_repeat('x', 70_000));
        self::assertResponseStatusCodeSame(422);
    }

    public function testAVisitorCannotFillTheDisk(): void
    {
        $client = static::createClient();
        $limit = (int) static::getContainer()->getParameter('app.max_designs');
        for ($i = 0; $i < $limit; ++$i) {
            self::send($client, 'POST', '/api/designs', ['document' => self::DOCUMENT]);
            self::assertResponseStatusCodeSame(201);
        }
        self::send($client, 'POST', '/api/designs', ['document' => self::DOCUMENT]);
        self::assertResponseStatusCodeSame(422);
    }
}
