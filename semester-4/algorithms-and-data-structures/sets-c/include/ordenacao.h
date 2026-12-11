/*
 * ordenacao.h
 *
 * Metodos de ordenacao (ordem crescente) de vetor de inteiros.
 *
 * Se "comparacoes" nao for NULL, recebe quantas comparacoes entre
 * elementos foram feitas, para comparar a eficiencia dos metodos.
 */
#ifndef ORDENACAO_H
#define ORDENACAO_H

/* Bubble sort (metodo da bolha): troca vizinhos fora de ordem ate
 * nao haver mais trocas. Simples, mas O(n^2). */
void ordenar_bubble_sort(int *v, int n, int *comparacoes);

/* Quick sort: escolhe um pivo, separa menores a esquerda e maiores a
 * direita e repete em cada lado. Em media O(n log n). */
void ordenar_quick_sort(int *v, int n, int *comparacoes);

#endif
