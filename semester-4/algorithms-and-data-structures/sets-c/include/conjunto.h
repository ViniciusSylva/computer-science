/*
 * conjunto.h
 *
 * Tipo abstrato de dados "Conjunto" de numeros inteiros.
 *
 * Um conjunto e uma colecao de elementos SEM repeticao e em que a ordem
 * nao importa: {1, 2, 3} = {3, 1, 2}. Aqui ele e guardado em um vetor
 * dinamico (cresce sozinho conforme recebe elementos).
 *
 * O campo "ordenado" diz se o vetor esta em ordem crescente. Quando esta,
 * a busca usa a busca binaria (rapida); quando nao esta, usa a busca
 * linear. Veja busca.h e ordenacao.h.
 */
#ifndef CONJUNTO_H
#define CONJUNTO_H

#include <stdbool.h>

typedef struct {
    int *elementos;   /* vetor com os elementos                    */
    int tamanho;      /* quantos elementos existem (cardinalidade)  */
    int capacidade;   /* quantos cabem antes de precisar crescer     */
    bool ordenado;    /* true se o vetor esta em ordem crescente     */
} Conjunto;

/* ---------- criacao e destruicao ---------- */
Conjunto *conjunto_criar(void);
Conjunto *conjunto_de_vetor(const int *v, int n);   /* ignora repetidos */
Conjunto *conjunto_copiar(const Conjunto *c);
void      conjunto_destruir(Conjunto *c);

/* ---------- operacoes basicas ---------- */
bool conjunto_inserir(Conjunto *c, int x);   /* false se x ja existia */
bool conjunto_remover(Conjunto *c, int x);   /* false se x nao existia */
bool conjunto_pertence(const Conjunto *c, int x);           /* x pertence a C ? */
int  conjunto_buscar(const Conjunto *c, int x, int *passos); /* indice ou -1 */
int  conjunto_cardinalidade(const Conjunto *c);              /* |C| */
bool conjunto_vazio(const Conjunto *c);
void conjunto_ordenar(Conjunto *c);                          /* quick sort */

/* ---------- comparacao entre conjuntos ---------- */
bool conjunto_subconjunto(const Conjunto *a, const Conjunto *b); /* A esta contido em B ? */
bool conjunto_iguais(const Conjunto *a, const Conjunto *b);      /* A = B ? */

/* ---------- operacoes entre conjuntos (devolvem um conjunto NOVO) ---------- */
Conjunto *conjunto_uniao(const Conjunto *a, const Conjunto *b);
Conjunto *conjunto_interseccao(const Conjunto *a, const Conjunto *b);
Conjunto *conjunto_diferenca(const Conjunto *a, const Conjunto *b);
Conjunto *conjunto_diferenca_simetrica(const Conjunto *a, const Conjunto *b);
/* Complementar de A em relacao ao universo U. Devolve NULL se A nao
 * estiver contido em U (nesse caso o complementar nao esta definido). */
Conjunto *conjunto_complementar(const Conjunto *a, const Conjunto *universo);

/* ---------- saida ---------- */
void conjunto_imprimir(const Conjunto *c);   /* ex.: {1, 2, 3} */

#endif
