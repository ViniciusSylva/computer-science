/*
 * funcao.h
 *
 * Funcoes vistas como relacoes especiais.
 *
 * Uma relacao f de A em B e FUNCAO quando todo elemento de A aparece
 * em EXATAMENTE UM par (a, b) de f: cada entrada tem uma unica saida.
 *
 *   injetora    : elementos diferentes de A tem imagens diferentes
 *                 (f(x1) = f(x2)  =>  x1 = x2)
 *   sobrejetora : a imagem e o contradominio B inteiro
 *                 (todo b de B e imagem de alguem)
 *                 -- tambem chamada de sobrejetiva; "subjetora" e um
 *                    erro comum de grafia --
 *   bijetora    : injetora E sobrejetora ao mesmo tempo
 *                 (so ela tem funcao inversa)
 */
#ifndef FUNCAO_H
#define FUNCAO_H

#include <stdbool.h>
#include "conjunto.h"
#include "relacao.h"

bool eh_funcao(const Relacao *f, const Conjunto *a, const Conjunto *b);
bool eh_injetora(const Relacao *f, const Conjunto *a, const Conjunto *b);
bool eh_sobrejetora(const Relacao *f, const Conjunto *a, const Conjunto *b);
bool eh_bijetora(const Relacao *f, const Conjunto *a, const Conjunto *b);

/* Valor de f(x). Devolve false se x nao tem imagem em f. */
bool funcao_aplicar(const Relacao *f, int x, int *resultado);

/* Inversa f^-1 de B em A. Devolve NULL se f nao for bijetora. */
Relacao *funcao_inversa(const Relacao *f, const Conjunto *a, const Conjunto *b);

/* Imprime a classificacao de f e o MOTIVO de cada resposta. */
void funcao_explicar(const Relacao *f, const Conjunto *a, const Conjunto *b);

#endif
