<?php

namespace App\Controller;

use App\Design\DesignStore;
use App\Design\DocumentValidator;
use App\Http\JsonBody;
use App\Http\Visitor;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/designs')]
final class DesignApiController extends AbstractController
{
    private const ID = ['id' => '[0-9a-f]{16}'];

    public function __construct(private readonly DesignStore $store, private readonly DocumentValidator $validator)
    {
    }

    #[Route('', name: 'api_designs', methods: ['GET'])]
    public function mine(Request $request): JsonResponse
    {
        $visitor = Visitor::key($request);

        return $this->privateJson(['designs' => null === $visitor ? [] : $this->store->ownedBy($visitor)]);
    }

    #[Route('', name: 'api_design_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        [$name, $document] = $this->read($request);
        $visitor = Visitor::key($request) ?? Visitor::newKey();
        $response = $this->privateJson($this->store->create($visitor, $name, $document), Response::HTTP_CREATED);
        Visitor::remember($request, $response, $visitor);

        return $response;
    }

    #[Route('/{id}', name: 'api_design_update', requirements: self::ID, methods: ['PUT'])]
    public function update(string $id, Request $request): JsonResponse
    {
        $this->requireOwner($request, $id);
        [$name, $document] = $this->read($request);

        return $this->privateJson($this->store->update($id, $name, $document));
    }

    #[Route('/{id}', name: 'api_design_delete', requirements: self::ID, methods: ['DELETE'])]
    public function delete(string $id, Request $request): Response
    {
        $this->store->delete($this->requireOwner($request, $id), $id);

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    /** @return array{string, array} */
    private function read(Request $request): array
    {
        $body = JsonBody::decode($request);

        return [JsonBody::text($body, 'name', 80) ?: 'Untitled design', $this->validator->clean($body['document'] ?? null)];
    }

    /** Answers 404 rather than 403, so ids of other people's designs are not confirmed. */
    private function requireOwner(Request $request, string $id): string
    {
        $visitor = Visitor::key($request);
        if (null === $visitor || !$this->store->owns($visitor, $id)) {
            throw $this->createNotFoundException('This design is not yours to change.');
        }

        return $visitor;
    }

    private function privateJson(array $data, int $status = Response::HTTP_OK): JsonResponse
    {
        return new JsonResponse($data, $status, ['Cache-Control' => 'private, no-store']);
    }
}
