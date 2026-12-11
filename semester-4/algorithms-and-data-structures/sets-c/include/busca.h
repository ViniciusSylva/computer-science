/*
 * busca.h
 *
 * Metodos de busca em vetor de inteiros.
 *
 * Os dois devolvem o INDICE onde x foi encontrado, ou -1 se x nao esta
 * no vetor. Se "passos" nao for NULL, recebe quantas comparacoes foram
 * feitas, para comparar a eficiencia dos dois metodos.
 */
#ifndef BUSCA_H
#define BUSCA_H

/* Busca linear (sequencial): olha um elemento por vez.
 * Funciona com qualquer vetor. Custo: O(n). */
int busca_linear(const int *v, int n, int x, int *passos);

/* Busca binaria: compara com o elemento do meio e descarta metade.
 * EXIGE vetor em ordem crescente. Custo: O(log n). */
int busca_binaria(const int *v, int n, int x, int *passos);

#endif
