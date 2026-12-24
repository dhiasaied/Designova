<?php

namespace App\Controller;

use App\Design\Catalogue;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

final class HomeController extends AbstractController
{
    #[Route('/', name: 'home', methods: ['GET'])]
    public function __invoke(Catalogue $catalogue): Response
    {
        return $this->render('home/index.html.twig', ['catalogue' => $catalogue->all()]);
    }
}
