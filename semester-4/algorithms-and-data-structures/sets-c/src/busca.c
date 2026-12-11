/*
 * busca.c - busca linear e busca binaria.
 */
#include "busca.h"

int busca_linear(const int *v, int n, int x, int *passos)
{
    int i;
    int cont = 0;

    for (i = 0; i < n; i++) {
        cont++;                 /* uma comparacao com v[i] */
        if (v[i] == x) {
            if (passos) *passos = cont;
            return i;           /* achou: devolve a posicao */
        }
    }
    if (passos) *passos = cont;
    return -1;                  /* percorreu tudo e nao achou */
}

int busca_binaria(const int *v, int n, int x, int *passos)
{
    int inicio = 0;
    int fim = n - 1;
    int cont = 0;

    while (inicio <= fim) {
        int meio = inicio + (fim - inicio) / 2;   /* evita estouro de (inicio+fim) */
        cont++;

        if (v[meio] == x) {
            if (passos) *passos = cont;
            return meio;
        }
        if (v[meio] < x)
            inicio = meio + 1;  /* x so pode estar na metade da direita */
        else
            fim = meio - 1;     /* x so pode estar na metade da esquerda */
    }
    if (passos) *passos = cont;
    return -1;
}
