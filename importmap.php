<?php

/**
 * Browser modules served by AssetMapper. No bundler and no Node build step.
 */
return [
    'home' => [
        'path' => './assets/home.js',
        'entrypoint' => true,
    ],
    'studio' => [
        'path' => './assets/studio.js',
        'entrypoint' => true,
    ],
    'three' => [
        'version' => '0.187.0',
    ],
    'gsap' => [
        'version' => '3.15.1',
    ],
    'gsap/ScrollTrigger.js' => [
        'version' => '3.15.1',
    ],
    'lenis' => [
        'version' => '1.3.29',
    ],
];
