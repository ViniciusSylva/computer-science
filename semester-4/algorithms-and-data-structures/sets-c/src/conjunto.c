/*
 * conjunto.c - implementacao do TAD Conjunto.
 *
 * Cada operacao entre conjuntos segue ao pe da letra a definicao
 * matematica (veja os comentarios), para facilitar o estudo.
 */
#include <stdio.h>
#include <stdlib.h>
#include "conjunto.h"
#include "busca.h"
#include "ordenacao.h"

#define CAPACIDADE_INICIAL 8

static void erro_memoria(void)
{
    fprintf(stderr, "Erro: memoria insuficiente.\n");
    exit(EXIT_FAILURE);
}

/* Garante espaco para pelo menos "minimo" elementos, dobrando o vetor. */
static void garantir_capacidade(Conjunto *c, int minimo)
{
    int nova;
    int *v;

    if (minimo <= c->capacidade)
        return;

    nova = c->capacidade > 0 ? c->capacidade : CAPACIDADE_INICIAL;
    while (nova < minimo)
        nova *= 2;

    v = realloc(c->elementos, (size_t)nova * sizeof *v);
    if (v == NULL)
        erro_memoria();

    c->elementos = v;
    c->capacidade = nova;
}

/* ===================== criacao e destruicao ===================== */

Conjunto *conjunto_criar(void)
{
    Conjunto *c = malloc(sizeof *c);
    if (c == NULL)
        erro_memoria();

    c->elementos = NULL;
    c->tamanho = 0;
    c->capacidade = 0;
    c->ordenado = true;     /* o conjunto vazio esta (trivialmente) ordenado */
    return c;
}

Conjunto *conjunto_de_vetor(const int *v, int n)
{
    int i;
    Conjunto *c = conjunto_criar();
    for (i = 0; i < n; i++)
        conjunto_inserir(c, v[i]);      /* repetidos sao ignorados */
    return c;
}

Conjunto *conjunto_copiar(const Conjunto *c)
{
    int i;
    Conjunto *copia = conjunto_criar();

    garantir_capacidade(copia, c->tamanho);
    for (i = 0; i < c->tamanho; i++)
        copia->elementos[i] = c->elementos[i];
    copia->tamanho = c->tamanho;
    copia->ordenado = c->ordenado;
    return copia;
}

void conjunto_destruir(Conjunto *c)
{
    if (c == NULL)
        return;
    free(c->elementos);
    free(c);
}

/* ======================= operacoes basicas ====================== */

/* Usa busca binaria se o vetor estiver ordenado; senao, busca linear. */
int conjunto_buscar(const Conjunto *c, int x, int *passos)
{
    if (c->ordenado)
        return busca_binaria(c->elementos, c->tamanho, x, passos);
    return busca_linear(c->elementos, c->tamanho, x, passos);
}

bool conjunto_pertence(const Conjunto *c, int x)
{
    return conjunto_buscar(c, x, NULL) != -1;
}

bool conjunto_inserir(Conjunto *c, int x)
{
    /* Conjunto nao tem repeticao: se ja existe, nao insere. */
    if (conjunto_pertence(c, x))
        return false;

    garantir_capacidade(c, c->tamanho + 1);

    /* Inserir no fim um valor menor que o ultimo quebra a ordem. */
    if (c->tamanho > 0 && x < c->elementos[c->tamanho - 1])
        c->ordenado = false;

    c->elementos[c->tamanho] = x;
    c->tamanho++;
    return true;
}

bool conjunto_remover(Conjunto *c, int x)
{
    int i;
    int pos = conjunto_buscar(c, x, NULL);

    if (pos == -1)
        return false;

    /* Desloca para a esquerda: mantem a ordem relativa dos demais. */
    for (i = pos; i < c->tamanho - 1; i++)
        c->elementos[i] = c->elementos[i + 1];
    c->tamanho--;
    return true;
}

int conjunto_cardinalidade(const Conjunto *c)
{
    return c->tamanho;
}

bool conjunto_vazio(const Conjunto *c)
{
    return c->tamanho == 0;
}

void conjunto_ordenar(Conjunto *c)
{
    ordenar_quick_sort(c->elementos, c->tamanho, NULL);
    c->ordenado = true;
}

/* =================== comparacao entre conjuntos ================== */

/* A esta contido em B  <=>  todo x de A tambem pertence a B. */
bool conjunto_subconjunto(const Conjunto *a, const Conjunto *b)
{
    int i;
    for (i = 0; i < a->tamanho; i++)
        if (!conjunto_pertence(b, a->elementos[i]))
            return false;
    return true;
}

/* A = B  <=>  A esta contido em B  e  B esta contido em A. */
bool conjunto_iguais(const Conjunto *a, const Conjunto *b)
{
    return a->tamanho == b->tamanho && conjunto_subconjunto(a, b);
}

/* ==================== operacoes entre conjuntos ================== */

/* A U B = { x | x pertence a A  OU  x pertence a B } */
Conjunto *conjunto_uniao(const Conjunto *a, const Conjunto *b)
{
    int i;
    Conjunto *r = conjunto_copiar(a);
    for (i = 0; i < b->tamanho; i++)
        conjunto_inserir(r, b->elementos[i]);   /* repetidos sao ignorados */
    conjunto_ordenar(r);
    return r;
}

/* A n B = { x | x pertence a A  E  x pertence a B } */
Conjunto *conjunto_interseccao(const Conjunto *a, const Conjunto *b)
{
    int i;
    Conjunto *r = conjunto_criar();
    for (i = 0; i < a->tamanho; i++)
        if (conjunto_pertence(b, a->elementos[i]))
            conjunto_inserir(r, a->elementos[i]);
    conjunto_ordenar(r);
    return r;
}

/* A - B = { x | x pertence a A  E  x NAO pertence a B } */
Conjunto *conjunto_diferenca(const Conjunto *a, const Conjunto *b)
{
    int i;
    Conjunto *r = conjunto_criar();
    for (i = 0; i < a->tamanho; i++)
        if (!conjunto_pertence(b, a->elementos[i]))
            conjunto_inserir(r, a->elementos[i]);
    conjunto_ordenar(r);
    return r;
}

/* A /\ B = (A - B) U (B - A): quem esta em exatamente um dos dois. */
Conjunto *conjunto_diferenca_simetrica(const Conjunto *a, const Conjunto *b)
{
    Conjunto *a_menos_b = conjunto_diferenca(a, b);
    Conjunto *b_menos_a = conjunto_diferenca(b, a);
    Conjunto *r = conjunto_uniao(a_menos_b, b_menos_a);
    conjunto_destruir(a_menos_b);
    conjunto_destruir(b_menos_a);
    return r;
}

/* A' = U - A, definido apenas quando A esta contido em U. */
Conjunto *conjunto_complementar(const Conjunto *a, const Conjunto *universo)
{
    if (!conjunto_subconjunto(a, universo))
        return NULL;
    return conjunto_diferenca(universo, a);
}

/* ============================== saida ============================ */

void conjunto_imprimir(const Conjunto *c)
{
    int i;

    if (c == NULL) {
        printf("(indefinido)");
        return;
    }
    if (c->tamanho == 0) {
        printf("{ } (vazio)");
        return;
    }
    printf("{");
    for (i = 0; i < c->tamanho; i++)
        printf(i == 0 ? "%d" : ", %d", c->elementos[i]);
    printf("}");
}
