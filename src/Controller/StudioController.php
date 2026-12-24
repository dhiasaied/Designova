<?php

namespace App\Controller;

use App\Design\Catalogue;
use App\Design\DesignStore;
use App\Http\Visitor;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

final class StudioController extends AbstractController
{
    public function __construct(private readonly Catalogue $catalogue)
    {
    }

    /** A new design: from ?template=slug, or a blank page. */
    #[Route('/studio', name: 'studio', methods: ['GET'])]
    public function new(Request $request): Response
    {
        $slug = $request->query->getString('template');
        $template = '' === $slug ? null : $this->catalogue->template($slug);
        if ('' !== $slug && null === $template) {
            throw $this->createNotFoundException('This template does not exist.');
        }

        return $this->studio(['id' => null, 'name' => $template['name'] ?? 'Untitled design', 'document' => $template['document'] ?? null]);
    }

    /** A saved design. Its owner edits it; anyone else with the link gets a copy. */
    #[Route('/studio/{id}', name: 'studio_open', requirements: ['id' => '[0-9a-f]{16}'], methods: ['GET'])]
    public function open(string $id, Request $request, DesignStore $store): Response
    {
        $design = $store->find($id) ?? throw $this->createNotFoundException('This design does not exist.');
        $visitor = Visitor::key($request);
        $owned = null !== $visitor && $store->owns($visitor, $id);

        return $this->studio([
            'id' => $owned ? $id : null,
            'name' => $owned ? $design['name'] : 'Copy of '.$design['name'],
            'document' => $design['document'],
        ]);
    }

    private function studio(array $design): Response
    {
        $response = $this->render('studio/index.html.twig', ['catalogue' => $this->catalogue->all(), 'design' => $design]);
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }
}
