<?php

namespace App\Twig;

use App\Http\CspNonce;
use Twig\Attribute\AsTwigFilter;
use Twig\Attribute\AsTwigFunction;

final class AppExtension
{
    public function __construct(private readonly CspNonce $nonce)
    {
    }

    #[AsTwigFunction('csp_nonce')]
    public function cspNonce(): string
    {
        return $this->nonce->get();
    }

    /** JSON that is safe to print inside a <script type="application/json"> block. */
    #[AsTwigFilter('json_block', isSafe: ['html'])]
    public function jsonBlock(mixed $value): string
    {
        return json_encode($value, \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_UNICODE | \JSON_HEX_TAG | \JSON_HEX_AMP);
    }
}
