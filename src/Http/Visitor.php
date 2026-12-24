<?php

namespace App\Http;

use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;

/** An anonymous random key in a cookie. It is what makes a saved design "yours". */
final class Visitor
{
    public const COOKIE = 'designova_visitor';

    public static function key(Request $request): ?string
    {
        $key = $request->cookies->get(self::COOKIE);

        return \is_string($key) && preg_match('/^[0-9a-f]{64}$/D', $key) ? $key : null;
    }

    public static function newKey(): string
    {
        return bin2hex(random_bytes(32));
    }

    public static function remember(Request $request, Response $response, string $key): void
    {
        $response->headers->setCookie(Cookie::create(self::COOKIE, $key, new \DateTimeImmutable('+1 year'))
            ->withHttpOnly(true)
            ->withSecure($request->isSecure())
            ->withSameSite(Cookie::SAMESITE_LAX));
    }
}
