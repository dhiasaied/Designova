<?php

namespace App\Tests\Controller;

use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

final class PagesTest extends WebTestCase
{
    public function testHomePageCarriesTheCatalogueAndASafePolicy(): void
    {
        $client = static::createClient();
        $crawler = $client->request('GET', '/');
        self::assertResponseIsSuccessful();
        self::assertSelectorTextContains('h1', 'Start with a thought.');
        $catalogue = json_decode($crawler->filter('#catalogue')->text(null, false), true);
        self::assertCount(12, $catalogue['templates']);
        self::assertCount(12, $crawler->filter('[data-template]'));
        $policy = (string) $client->getResponse()->headers->get('Content-Security-Policy');
        self::assertStringContainsString("default-src 'self'", $policy);
        self::assertStringNotContainsString('unsafe', $policy);
    }

    public function testStudioOpensBlankOrWithATemplate(): void
    {
        $client = static::createClient();
        $crawler = $client->request('GET', '/studio');
        self::assertResponseIsSuccessful();
        self::assertNull(json_decode($crawler->filter('#design')->text(null, false), true)['document']);

        $crawler = $client->request('GET', '/studio?template=run-club');
        self::assertSame('story', json_decode($crawler->filter('#design')->text(null, false), true)['document']['format']);
    }

    public function testUnknownTemplateOrDesignIsNotFound(): void
    {
        $client = static::createClient();
        $client->request('GET', '/studio?template=nope');
        self::assertResponseStatusCodeSame(404);
        $client->request('GET', '/studio/0123456789abcdef');
        self::assertResponseStatusCodeSame(404);
    }
}
