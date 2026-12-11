/*
 * relacao.h
 *
 * Relacao binaria entre conjuntos de inteiros.
 *
 * Uma relacao R de A em B e qualquer subconjunto do produto cartesiano
 * A x B, ou seja, um conjunto de pares ordenados (a, b) com a em A e
 * b em B. Escrevemos "a R b" quando (a, b) pertence a R.
 */
#ifndef RELACAO_H
#define RELACAO_H

#include <stdbool.h>
#include "conjunto.h"

typedef struct {
    int a;   /* primeira coordenada (vem de A) */
    int b;   /* segunda coordenada  (vem de B) */
} Par;

typedef struct {
    Par *pares;
    int tamanho;
    int capacidade;
} Relacao;

/* ---------- criacao e destruicao ---------- */
Relacao *relacao_criar(void);
void     relacao_destruir(Relacao *r);
bool     relacao_inserir(Relacao *r, int a, int b);   /* false se o par ja existia */
bool     relacao_contem(const Relacao *r, int a, int b);

/* A x B = { (a, b) | a pertence a A e b pertence a B } */
Relacao *produto_cartesiano(const Conjunto *a, const Conjunto *b);

/* R e relacao de A em B se R esta contido em A x B */
bool relacao_valida(const Relacao *r, const Conjunto *a, const Conjunto *b);

Conjunto *relacao_dominio(const Relacao *r);   /* primeiras coordenadas */
Conjunto *relacao_imagem(const Relacao *r);    /* segundas coordenadas  */
Relacao  *relacao_inversa(const Relacao *r);   /* troca (a,b) por (b,a)  */

/* ---------- propriedades de uma relacao em A (R contido em A x A) ---------- */
bool relacao_reflexiva(const Relacao *r, const Conjunto *a);
bool relacao_simetrica(const Relacao *r);
bool relacao_antissimetrica(const Relacao *r);
bool relacao_transitiva(const Relacao *r);
bool relacao_equivalencia(const Relacao *r, const Conjunto *a);
bool relacao_ordem_parcial(const Relacao *r, const Conjunto *a);

void relacao_imprimir(const Relacao *r);   /* ex.: {(1, 4), (2, 5)} */

#endif
