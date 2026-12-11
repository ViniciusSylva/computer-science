/*
 * funcao.c - funcao, injetora, sobrejetora e bijetora.
 */
#include <stdio.h>
#include "funcao.h"

/* Quantos pares de f tem "x" como primeira coordenada. */
static int quantas_imagens(const Relacao *f, int x)
{
    int i, cont = 0;
    for (i = 0; i < f->tamanho; i++)
        if (f->pares[i].a == x)
            cont++;
    return cont;
}

/* Quantos pares de f tem "y" como segunda coordenada. */
static int quantas_origens(const Relacao *f, int y)
{
    int i, cont = 0;
    for (i = 0; i < f->tamanho; i++)
        if (f->pares[i].b == y)
            cont++;
    return cont;
}

/* f e funcao de A em B quando:
 *   1. f esta contida em A x B; e
 *   2. todo x de A tem EXATAMENTE UMA imagem (nem zero, nem duas). */
bool eh_funcao(const Relacao *f, const Conjunto *a, const Conjunto *b)
{
    int i;

    if (!relacao_valida(f, a, b))
        return false;

    for (i = 0; i < a->tamanho; i++)
        if (quantas_imagens(f, a->elementos[i]) != 1)
            return false;
    return true;
}

/* Injetora: nenhum y de B e imagem de dois x diferentes. */
bool eh_injetora(const Relacao *f, const Conjunto *a, const Conjunto *b)
{
    int i;

    if (!eh_funcao(f, a, b))
        return false;

    for (i = 0; i < b->tamanho; i++)
        if (quantas_origens(f, b->elementos[i]) > 1)
            return false;
    return true;
}

/* Sobrejetora: todo y de B e imagem de pelo menos um x (Im(f) = B). */
bool eh_sobrejetora(const Relacao *f, const Conjunto *a, const Conjunto *b)
{
    int i;

    if (!eh_funcao(f, a, b))
        return false;

    for (i = 0; i < b->tamanho; i++)
        if (quantas_origens(f, b->elementos[i]) == 0)
            return false;
    return true;
}

/* Bijetora: injetora e sobrejetora (correspondencia um a um). */
bool eh_bijetora(const Relacao *f, const Conjunto *a, const Conjunto *b)
{
    return eh_injetora(f, a, b) && eh_sobrejetora(f, a, b);
}

bool funcao_aplicar(const Relacao *f, int x, int *resultado)
{
    int i;
    for (i = 0; i < f->tamanho; i++) {
        if (f->pares[i].a == x) {
            *resultado = f->pares[i].b;
            return true;
        }
    }
    return false;
}

Relacao *funcao_inversa(const Relacao *f, const Conjunto *a, const Conjunto *b)
{
    if (!eh_bijetora(f, a, b))
        return NULL;
    return relacao_inversa(f);
}

void funcao_explicar(const Relacao *f, const Conjunto *a, const Conjunto *b)
{
    int i;
    bool injetora = true;
    bool sobrejetora = true;

    printf("  f = ");
    relacao_imprimir(f);
    printf("\n");

    /* --- e funcao? --- */
    if (!relacao_valida(f, a, b)) {
        printf("  NAO e funcao de A em B: existe par fora de A x B.\n");
        return;
    }
    for (i = 0; i < a->tamanho; i++) {
        int x = a->elementos[i];
        int n = quantas_imagens(f, x);
        if (n == 0) {
            printf("  NAO e funcao: o elemento %d de A nao tem imagem.\n", x);
            return;
        }
        if (n > 1) {
            printf("  NAO e funcao: o elemento %d de A tem %d imagens.\n", x, n);
            return;
        }
    }
    printf("  E funcao: cada elemento de A tem exatamente uma imagem.\n");

    /* --- injetora? --- */
    for (i = 0; i < b->tamanho; i++) {
        int y = b->elementos[i];
        if (quantas_origens(f, y) > 1) {
            printf("  NAO e injetora: %d e imagem de mais de um elemento.\n", y);
            injetora = false;
            break;
        }
    }
    if (injetora)
        printf("  E injetora: elementos diferentes tem imagens diferentes.\n");

    /* --- sobrejetora? --- */
    for (i = 0; i < b->tamanho; i++) {
        int y = b->elementos[i];
        if (quantas_origens(f, y) == 0) {
            printf("  NAO e sobrejetora: %d de B nao e imagem de ninguem.\n", y);
            sobrejetora = false;
            break;
        }
    }
    if (sobrejetora)
        printf("  E sobrejetora: a imagem e todo o contradominio B.\n");

    /* --- bijetora? --- */
    if (injetora && sobrejetora) {
        Relacao *inv = relacao_inversa(f);
        printf("  E BIJETORA. Inversa f^-1 = ");
        relacao_imprimir(inv);
        printf("\n");
        relacao_destruir(inv);
    } else {
        printf("  NAO e bijetora (precisa ser injetora E sobrejetora).\n");
    }
}
