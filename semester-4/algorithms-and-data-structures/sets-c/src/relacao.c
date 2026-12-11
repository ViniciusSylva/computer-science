/*
 * relacao.c - relacoes binarias e suas propriedades.
 */
#include <stdio.h>
#include <stdlib.h>
#include "relacao.h"

#define CAPACIDADE_INICIAL 8

static void erro_memoria(void)
{
    fprintf(stderr, "Erro: memoria insuficiente.\n");
    exit(EXIT_FAILURE);
}

static void garantir_capacidade(Relacao *r, int minimo)
{
    int nova;
    Par *p;

    if (minimo <= r->capacidade)
        return;

    nova = r->capacidade > 0 ? r->capacidade : CAPACIDADE_INICIAL;
    while (nova < minimo)
        nova *= 2;

    p = realloc(r->pares, (size_t)nova * sizeof *p);
    if (p == NULL)
        erro_memoria();

    r->pares = p;
    r->capacidade = nova;
}

/* ===================== criacao e destruicao ===================== */

Relacao *relacao_criar(void)
{
    Relacao *r = malloc(sizeof *r);
    if (r == NULL)
        erro_memoria();
    r->pares = NULL;
    r->tamanho = 0;
    r->capacidade = 0;
    return r;
}

void relacao_destruir(Relacao *r)
{
    if (r == NULL)
        return;
    free(r->pares);
    free(r);
}

bool relacao_contem(const Relacao *r, int a, int b)
{
    int i;
    for (i = 0; i < r->tamanho; i++)
        if (r->pares[i].a == a && r->pares[i].b == b)
            return true;
    return false;
}

bool relacao_inserir(Relacao *r, int a, int b)
{
    if (relacao_contem(r, a, b))
        return false;               /* relacao e conjunto: sem repetidos */
    garantir_capacidade(r, r->tamanho + 1);
    r->pares[r->tamanho].a = a;
    r->pares[r->tamanho].b = b;
    r->tamanho++;
    return true;
}

/* A x B: combina cada elemento de A com cada elemento de B.
 * |A x B| = |A| * |B| */
Relacao *produto_cartesiano(const Conjunto *a, const Conjunto *b)
{
    int i, j;
    Relacao *r = relacao_criar();
    for (i = 0; i < a->tamanho; i++)
        for (j = 0; j < b->tamanho; j++)
            relacao_inserir(r, a->elementos[i], b->elementos[j]);
    return r;
}

/* R esta contido em A x B  <=>  em todo par (a, b), a em A e b em B. */
bool relacao_valida(const Relacao *r, const Conjunto *a, const Conjunto *b)
{
    int i;
    for (i = 0; i < r->tamanho; i++)
        if (!conjunto_pertence(a, r->pares[i].a) ||
            !conjunto_pertence(b, r->pares[i].b))
            return false;
    return true;
}

Conjunto *relacao_dominio(const Relacao *r)
{
    int i;
    Conjunto *d = conjunto_criar();
    for (i = 0; i < r->tamanho; i++)
        conjunto_inserir(d, r->pares[i].a);
    conjunto_ordenar(d);
    return d;
}

Conjunto *relacao_imagem(const Relacao *r)
{
    int i;
    Conjunto *im = conjunto_criar();
    for (i = 0; i < r->tamanho; i++)
        conjunto_inserir(im, r->pares[i].b);
    conjunto_ordenar(im);
    return im;
}

Relacao *relacao_inversa(const Relacao *r)
{
    int i;
    Relacao *inv = relacao_criar();
    for (i = 0; i < r->tamanho; i++)
        relacao_inserir(inv, r->pares[i].b, r->pares[i].a);
    return inv;
}

/* ====================== propriedades em A x A ==================== */

/* Reflexiva: para todo a de A, (a, a) pertence a R. */
bool relacao_reflexiva(const Relacao *r, const Conjunto *a)
{
    int i;
    for (i = 0; i < a->tamanho; i++)
        if (!relacao_contem(r, a->elementos[i], a->elementos[i]))
            return false;
    return true;
}

/* Simetrica: se (a, b) pertence a R, entao (b, a) tambem pertence. */
bool relacao_simetrica(const Relacao *r)
{
    int i;
    for (i = 0; i < r->tamanho; i++)
        if (!relacao_contem(r, r->pares[i].b, r->pares[i].a))
            return false;
    return true;
}

/* Antissimetrica: se (a, b) e (b, a) pertencem a R, entao a = b. */
bool relacao_antissimetrica(const Relacao *r)
{
    int i;
    for (i = 0; i < r->tamanho; i++) {
        int x = r->pares[i].a;
        int y = r->pares[i].b;
        if (x != y && relacao_contem(r, y, x))
            return false;
    }
    return true;
}

/* Transitiva: se (a, b) e (b, c) pertencem a R, entao (a, c) pertence. */
bool relacao_transitiva(const Relacao *r)
{
    int i, j;
    for (i = 0; i < r->tamanho; i++)
        for (j = 0; j < r->tamanho; j++)
            if (r->pares[i].b == r->pares[j].a &&
                !relacao_contem(r, r->pares[i].a, r->pares[j].b))
                return false;
    return true;
}

/* Equivalencia = reflexiva + simetrica + transitiva. */
bool relacao_equivalencia(const Relacao *r, const Conjunto *a)
{
    return relacao_reflexiva(r, a) && relacao_simetrica(r) && relacao_transitiva(r);
}

/* Ordem parcial = reflexiva + antissimetrica + transitiva. */
bool relacao_ordem_parcial(const Relacao *r, const Conjunto *a)
{
    return relacao_reflexiva(r, a) && relacao_antissimetrica(r) && relacao_transitiva(r);
}

/* ============================== saida ============================ */

void relacao_imprimir(const Relacao *r)
{
    int i;

    if (r == NULL) {
        printf("(indefinida)");
        return;
    }
    if (r->tamanho == 0) {
        printf("{ } (vazia)");
        return;
    }
    printf("{");
    for (i = 0; i < r->tamanho; i++)
        printf(i == 0 ? "(%d, %d)" : ", (%d, %d)", r->pares[i].a, r->pares[i].b);
    printf("}");
}
