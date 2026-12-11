/*
 * ordenacao.c - bubble sort e quick sort.
 */
#include <stdbool.h>
#include "ordenacao.h"

static void trocar(int *x, int *y)
{
    int aux = *x;
    *x = *y;
    *y = aux;
}

/* Compara a < b contando a comparacao. */
static bool menor(int a, int b, int *comparacoes)
{
    if (comparacoes) (*comparacoes)++;
    return a < b;
}

/* ------------------------------------------------------------------ */
/* Bubble sort                                                         */
/* A cada passada, o maior elemento ainda fora do lugar "borbulha" ate */
/* o fim do vetor. Se uma passada inteira nao trocou nada, o vetor ja  */
/* esta ordenado e podemos parar antes.                                */
/* ------------------------------------------------------------------ */
void ordenar_bubble_sort(int *v, int n, int *comparacoes)
{
    int i, j;

    if (comparacoes) *comparacoes = 0;

    for (i = 0; i < n - 1; i++) {
        bool trocou = false;
        for (j = 0; j < n - 1 - i; j++) {
            if (menor(v[j + 1], v[j], comparacoes)) {
                trocar(&v[j], &v[j + 1]);
                trocou = true;
            }
        }
        if (!trocou)
            break;
    }
}

/* ------------------------------------------------------------------ */
/* Quick sort (particao de Hoare, pivo = elemento do meio)             */
/* 1. escolhe um pivo;                                                 */
/* 2. i anda da esquerda ate achar alguem >= pivo,                     */
/*    j anda da direita ate achar alguem <= pivo, e os dois trocam;    */
/* 3. quando i e j se cruzam, tudo a esquerda de i e <= pivo e tudo a  */
/*    direita de j e >= pivo; ordena cada lado recursivamente.         */
/* ------------------------------------------------------------------ */
static void quick_sort_rec(int *v, int inicio, int fim, int *comparacoes)
{
    int i = inicio;
    int j = fim;
    int pivo;

    if (inicio >= fim)
        return;                         /* 0 ou 1 elemento: ja ordenado */

    pivo = v[inicio + (fim - inicio) / 2];

    while (i <= j) {
        while (menor(v[i], pivo, comparacoes)) i++;
        while (menor(pivo, v[j], comparacoes)) j--;
        if (i <= j) {
            trocar(&v[i], &v[j]);
            i++;
            j--;
        }
    }
    quick_sort_rec(v, inicio, j, comparacoes);
    quick_sort_rec(v, i, fim, comparacoes);
}

void ordenar_quick_sort(int *v, int n, int *comparacoes)
{
    if (comparacoes) *comparacoes = 0;
    quick_sort_rec(v, 0, n - 1, comparacoes);
}
