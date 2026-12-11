/*
 * testes.c - testes automaticos de todas as operacoes.
 *
 * Rode com:  make test
 * Cada verificacao imprime [OK] ou [FALHOU]; o programa sai com codigo 1
 * se alguma falhar.
 */
#include <stdio.h>
#include "conjunto.h"
#include "busca.h"
#include "ordenacao.h"
#include "relacao.h"
#include "funcao.h"

static int total = 0;
static int falhas = 0;

#define VERIFICA(cond)                                                   \
    do {                                                                 \
        total++;                                                         \
        if (cond) {                                                      \
            printf("[OK]     %s\n", #cond);                              \
        } else {                                                         \
            falhas++;                                                    \
            printf("[FALHOU] %s  (linha %d)\n", #cond, __LINE__);        \
        }                                                                \
    } while (0)

/* Cria um conjunto a partir de um vetor literal. */
#define CONJ(...) conjunto_de_vetor((int[]){__VA_ARGS__}, \
                                    (int)(sizeof((int[]){__VA_ARGS__}) / sizeof(int)))

static bool igual(Conjunto *obtido, Conjunto *esperado)
{
    bool r = conjunto_iguais(obtido, esperado);
    conjunto_destruir(obtido);
    conjunto_destruir(esperado);
    return r;
}

static Relacao *rel(const int *pares, int n)
{
    int i;
    Relacao *r = relacao_criar();
    for (i = 0; i + 1 < n; i += 2)
        relacao_inserir(r, pares[i], pares[i + 1]);
    return r;
}

static void testes_conjunto(void)
{
    Conjunto *a = CONJ(5, 3, 1, 4, 3);   /* o 3 repetido e ignorado */
    Conjunto *b = CONJ(4, 6, 3, 8);
    Conjunto *u = CONJ(1, 2, 3, 4, 5, 6, 7, 8, 9, 10);
    Conjunto *vazio = conjunto_criar();
    Conjunto *fora = CONJ(42);

    printf("\n--- Conjuntos ---\n");
    VERIFICA(conjunto_cardinalidade(a) == 4);
    VERIFICA(conjunto_pertence(a, 5));
    VERIFICA(!conjunto_pertence(a, 2));
    VERIFICA(!conjunto_inserir(a, 1));      /* ja existe */
    VERIFICA(igual(conjunto_copiar(a), CONJ(4, 1, 5, 3)));  /* ordem nao importa */

    VERIFICA(igual(conjunto_uniao(a, b), CONJ(1, 3, 4, 5, 6, 8)));
    VERIFICA(igual(conjunto_interseccao(a, b), CONJ(3, 4)));
    VERIFICA(igual(conjunto_diferenca(a, b), CONJ(1, 5)));
    VERIFICA(igual(conjunto_diferenca(b, a), CONJ(6, 8)));
    VERIFICA(igual(conjunto_diferenca_simetrica(a, b), CONJ(1, 5, 6, 8)));
    VERIFICA(igual(conjunto_complementar(a, u), CONJ(2, 6, 7, 8, 9, 10)));
    VERIFICA(conjunto_complementar(fora, u) == NULL);   /* 42 fora de U */

    /* Propriedades classicas */
    VERIFICA(igual(conjunto_uniao(a, vazio), conjunto_copiar(a)));          /* A U {} = A */
    VERIFICA(igual(conjunto_interseccao(a, vazio), conjunto_criar()));      /* A n {} = {} */
    VERIFICA(igual(conjunto_uniao(a, b), conjunto_uniao(b, a)));            /* comutativa */
    VERIFICA(igual(conjunto_diferenca(a, a), conjunto_criar()));            /* A - A = {} */
    VERIFICA(conjunto_subconjunto(vazio, a));                               /* {} contido em A */
    VERIFICA(conjunto_subconjunto(a, u));
    VERIFICA(!conjunto_subconjunto(u, a));

    /* De Morgan: (A U B)' = A' n B' */
    {
        Conjunto *uab = conjunto_uniao(a, b);
        Conjunto *ca = conjunto_complementar(a, u);
        Conjunto *cb = conjunto_complementar(b, u);
        VERIFICA(igual(conjunto_complementar(uab, u), conjunto_interseccao(ca, cb)));
        conjunto_destruir(uab);
        conjunto_destruir(ca);
        conjunto_destruir(cb);
    }

    VERIFICA(conjunto_remover(a, 3));
    VERIFICA(!conjunto_pertence(a, 3));
    VERIFICA(!conjunto_remover(a, 3));

    conjunto_destruir(a);
    conjunto_destruir(b);
    conjunto_destruir(u);
    conjunto_destruir(vazio);
    conjunto_destruir(fora);
}

static bool esta_ordenado(const int *v, int n)
{
    int i;
    for (i = 1; i < n; i++)
        if (v[i - 1] > v[i])
            return false;
    return true;
}

static void testes_busca_ordenacao(void)
{
    int v1[] = {9, 2, 7, 1, 8, 3, -4, 0};
    int v2[] = {9, 2, 7, 1, 8, 3, -4, 0};
    int um[] = {7};
    int ordenado[] = {1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31};
    int passos = 0;
    Conjunto *c = CONJ(10, 2, 8);

    printf("\n--- Ordenacao ---\n");
    ordenar_bubble_sort(v1, 8, NULL);
    ordenar_quick_sort(v2, 8, NULL);
    VERIFICA(esta_ordenado(v1, 8));
    VERIFICA(esta_ordenado(v2, 8));
    VERIFICA(v1[0] == -4 && v1[7] == 9);
    ordenar_quick_sort(um, 1, NULL);
    VERIFICA(um[0] == 7);
    ordenar_quick_sort(um, 0, NULL);        /* vetor vazio nao quebra */
    VERIFICA(!c->ordenado);
    conjunto_ordenar(c);
    VERIFICA(c->ordenado && esta_ordenado(c->elementos, c->tamanho));

    printf("\n--- Busca ---\n");
    {
        int desordenado[] = {9, 2, 7, 1, 8};
        VERIFICA(busca_linear(desordenado, 5, 7, NULL) == 2);
        VERIFICA(busca_linear(desordenado, 5, 100, NULL) == -1);
    }
    VERIFICA(busca_binaria(ordenado, 16, 1, NULL) == 0);
    VERIFICA(busca_binaria(ordenado, 16, 31, NULL) == 15);
    VERIFICA(busca_binaria(ordenado, 16, 4, NULL) == -1);
    VERIFICA(busca_binaria(ordenado, 0, 4, NULL) == -1);
    busca_binaria(ordenado, 16, 31, &passos);
    VERIFICA(passos <= 5);                  /* log2(16) + 1 */
    busca_linear(ordenado, 16, 31, &passos);
    VERIFICA(passos == 16);
    VERIFICA(conjunto_buscar(c, 8, NULL) == 1);   /* {2, 8, 10} */

    conjunto_destruir(c);
}

static void testes_relacao(void)
{
    Conjunto *a = CONJ(1, 2, 3);
    Conjunto *b = CONJ(4, 5);
    Relacao *prod = produto_cartesiano(a, b);
    int pr[] = {1, 4, 3, 5};
    Relacao *r = rel(pr, 4);
    int fora_pares[] = {1, 9};
    Relacao *fora = rel(fora_pares, 2);

    /* relacoes em {1,2,3} */
    int p_igual[] = {1, 1, 2, 2, 3, 3};
    int p_menor_igual[] = {1, 1, 1, 2, 1, 3, 2, 2, 2, 3, 3, 3};
    int p_nao_trans[] = {1, 2, 2, 3};
    Relacao *igualdade = rel(p_igual, 6);
    Relacao *menor_igual = rel(p_menor_igual, 12);
    Relacao *nao_trans = rel(p_nao_trans, 4);

    printf("\n--- Relacoes ---\n");
    VERIFICA(prod->tamanho == 6);                   /* 3 * 2 */
    VERIFICA(relacao_contem(prod, 2, 5));
    VERIFICA(relacao_valida(r, a, b));
    VERIFICA(!relacao_valida(fora, a, b));
    VERIFICA(igual(relacao_dominio(r), CONJ(1, 3)));
    VERIFICA(igual(relacao_imagem(r), CONJ(4, 5)));
    {
        Relacao *inv = relacao_inversa(r);
        VERIFICA(relacao_contem(inv, 4, 1) && relacao_contem(inv, 5, 3));
        relacao_destruir(inv);
    }

    VERIFICA(relacao_equivalencia(igualdade, a));
    VERIFICA(relacao_ordem_parcial(igualdade, a));  /* igualdade e as duas coisas */
    VERIFICA(relacao_ordem_parcial(menor_igual, a));
    VERIFICA(!relacao_simetrica(menor_igual));
    VERIFICA(!relacao_transitiva(nao_trans));       /* falta (1,3) */
    VERIFICA(!relacao_reflexiva(nao_trans, a));

    relacao_destruir(prod);
    relacao_destruir(r);
    relacao_destruir(fora);
    relacao_destruir(igualdade);
    relacao_destruir(menor_igual);
    relacao_destruir(nao_trans);
    conjunto_destruir(a);
    conjunto_destruir(b);
}

static void testes_funcao(void)
{
    Conjunto *a3 = CONJ(1, 2, 3);
    Conjunto *b3 = CONJ(4, 5, 6);
    Conjunto *b2 = CONJ(4, 5);
    Conjunto *a2 = CONJ(1, 2);

    int p_bij[] = {1, 4, 2, 5, 3, 6};
    int p_sobre[] = {1, 4, 2, 5, 3, 5};
    int p_inj[] = {1, 4, 2, 6};
    int p_duas[] = {1, 4, 1, 5, 2, 6, 3, 6};    /* 1 tem duas imagens */
    int p_falta[] = {1, 4, 2, 5};               /* 3 sem imagem */

    Relacao *bij = rel(p_bij, 6);
    Relacao *sobre = rel(p_sobre, 6);
    Relacao *inj = rel(p_inj, 4);
    Relacao *duas = rel(p_duas, 8);
    Relacao *falta = rel(p_falta, 4);
    int y = 0;

    printf("\n--- Funcoes ---\n");
    VERIFICA(eh_funcao(bij, a3, b3));
    VERIFICA(eh_injetora(bij, a3, b3));
    VERIFICA(eh_sobrejetora(bij, a3, b3));
    VERIFICA(eh_bijetora(bij, a3, b3));

    VERIFICA(eh_sobrejetora(sobre, a3, b2));
    VERIFICA(!eh_injetora(sobre, a3, b2));
    VERIFICA(!eh_bijetora(sobre, a3, b2));

    VERIFICA(eh_injetora(inj, a2, b3));
    VERIFICA(!eh_sobrejetora(inj, a2, b3));
    VERIFICA(!eh_bijetora(inj, a2, b3));

    VERIFICA(!eh_funcao(duas, a3, b3));
    VERIFICA(!eh_funcao(falta, a3, b3));

    VERIFICA(funcao_aplicar(bij, 2, &y) && y == 5);
    VERIFICA(!funcao_aplicar(bij, 9, &y));
    {
        Relacao *inv = funcao_inversa(bij, a3, b3);
        VERIFICA(inv != NULL && eh_bijetora(inv, b3, a3));
        relacao_destruir(inv);
    }
    VERIFICA(funcao_inversa(sobre, a3, b2) == NULL);

    relacao_destruir(bij);
    relacao_destruir(sobre);
    relacao_destruir(inj);
    relacao_destruir(duas);
    relacao_destruir(falta);
    conjunto_destruir(a3);
    conjunto_destruir(b3);
    conjunto_destruir(b2);
    conjunto_destruir(a2);
}

int main(void)
{
    testes_conjunto();
    testes_busca_ordenacao();
    testes_relacao();
    testes_funcao();

    printf("\n%d de %d verificacoes passaram.\n", total - falhas, total);
    return falhas == 0 ? 0 : 1;
}
