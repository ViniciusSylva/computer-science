/*
 * main.c - menu interativo e demonstracao das operacoes com conjuntos.
 *
 * Uso:
 *   ./conjuntos          abre o menu interativo
 *   ./conjuntos --demo   roda uma demonstracao completa com exemplos prontos
 *
 * Os elementos podem ser digitados em qualquer formato que contenha os
 * numeros: "1 2 3", "1,2,3" ou "{1, 2, 3}". Pares de uma relacao sao lidos
 * dois a dois: "(1,4) (2,5)" ou "1 4 2 5".
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "conjunto.h"
#include "busca.h"
#include "ordenacao.h"
#include "relacao.h"
#include "funcao.h"

#define MAX_LINHA 1024
#define MAX_NUMEROS 256

/* ============================ entrada ============================ */

/* Le uma linha do teclado. Devolve 0 no fim da entrada (Ctrl+D / Ctrl+Z). */
static int ler_linha(char *buf, int tam)
{
    size_t n;
    if (fgets(buf, tam, stdin) == NULL)
        return 0;
    n = strlen(buf);
    if (n > 0 && buf[n - 1] == '\n')
        buf[n - 1] = '\0';
    return 1;
}

/* Extrai todos os inteiros de um texto, ignorando o que nao for numero. */
static int extrair_inteiros(const char *s, int *v, int max)
{
    int n = 0;
    const char *p = s;
    char *fim;

    while (*p != '\0' && n < max) {
        long x = strtol(p, &fim, 10);
        if (fim == p) {          /* nao comecou um numero aqui: avanca */
            p++;
            continue;
        }
        v[n++] = (int)x;
        p = fim;
    }
    return n;
}

static Conjunto *ler_conjunto(const char *nome)
{
    char linha[MAX_LINHA];
    int v[MAX_NUMEROS];
    int n;

    printf("Elementos de %s (ex.: 1 2 3; ENTER = vazio): ", nome);
    if (!ler_linha(linha, sizeof linha))
        return conjunto_criar();
    n = extrair_inteiros(linha, v, MAX_NUMEROS);
    return conjunto_de_vetor(v, n);
}

static Relacao *ler_relacao(void)
{
    char linha[MAX_LINHA];
    int v[MAX_NUMEROS];
    int n, i;
    Relacao *r = relacao_criar();

    printf("Pares da relacao (ex.: (1,4) (2,5) (3,6)): ");
    if (!ler_linha(linha, sizeof linha))
        return r;
    n = extrair_inteiros(linha, v, MAX_NUMEROS);
    if (n % 2 != 0)
        printf("Aviso: numero impar de valores; o ultimo foi ignorado.\n");
    for (i = 0; i + 1 < n; i += 2)
        relacao_inserir(r, v[i], v[i + 1]);
    return r;
}

/* ============================ saida ============================== */

static void mostrar(const char *rotulo, const Conjunto *c)
{
    printf("  %-14s = ", rotulo);
    conjunto_imprimir(c);
    printf("\n");
}

/* Mostra o resultado de uma operacao e libera a memoria dele. */
static void mostrar_e_liberar(const char *rotulo, Conjunto *c)
{
    mostrar(rotulo, c);
    conjunto_destruir(c);
}

static void sim_nao(const char *pergunta, bool resposta)
{
    printf("  %-28s %s\n", pergunta, resposta ? "SIM" : "NAO");
}

static void titulo(const char *texto)
{
    printf("\n==== %s ====\n", texto);
}

/* ========================= cada operacao ========================= */

static void op_uniao(const Conjunto *a, const Conjunto *b)
{
    titulo("UNIAO");
    mostrar("A", a);
    mostrar("B", b);
    mostrar_e_liberar("A uniao B", conjunto_uniao(a, b));
}

static void op_interseccao(const Conjunto *a, const Conjunto *b)
{
    Conjunto *i = conjunto_interseccao(a, b);
    titulo("INTERSECCAO");
    mostrar("A", a);
    mostrar("B", b);
    mostrar("A inter B", i);
    if (conjunto_vazio(i))
        printf("  A e B sao DISJUNTOS (nao tem elemento em comum).\n");
    conjunto_destruir(i);
}

static void op_diferenca(const Conjunto *a, const Conjunto *b)
{
    titulo("DIFERENCA");
    mostrar("A", a);
    mostrar("B", b);
    mostrar_e_liberar("A - B", conjunto_diferenca(a, b));
    mostrar_e_liberar("B - A", conjunto_diferenca(b, a));
    mostrar_e_liberar("A dif.sim. B", conjunto_diferenca_simetrica(a, b));
}

static void op_complementar(const Conjunto *a, const Conjunto *b, const Conjunto *u)
{
    Conjunto *ca = conjunto_complementar(a, u);
    Conjunto *cb = conjunto_complementar(b, u);

    titulo("COMPLEMENTAR (em relacao ao universo U)");
    mostrar("U", u);
    mostrar("A", a);
    if (ca)
        mostrar("A' = U - A", ca);
    else
        printf("  A' nao existe: A nao esta contido em U.\n");
    mostrar("B", b);
    if (cb)
        mostrar("B' = U - B", cb);
    else
        printf("  B' nao existe: B nao esta contido em U.\n");

    conjunto_destruir(ca);
    conjunto_destruir(cb);
}

static void op_comparacoes(const Conjunto *a, const Conjunto *b)
{
    titulo("COMPARACOES");
    printf("  |A| = %d    |B| = %d\n", conjunto_cardinalidade(a), conjunto_cardinalidade(b));
    sim_nao("A esta contido em B?", conjunto_subconjunto(a, b));
    sim_nao("B esta contido em A?", conjunto_subconjunto(b, a));
    sim_nao("A = B?", conjunto_iguais(a, b));
}

/* Mostra a busca linear no conjunto como esta e a binaria numa copia ordenada. */
static void op_busca(const Conjunto *c, const char *nome, int x)
{
    int passos = 0;
    int pos;
    Conjunto *ordenado = conjunto_copiar(c);
    conjunto_ordenar(ordenado);

    titulo("BUSCA");
    printf("  Procurando %d em %s.\n", x, nome);

    mostrar("vetor", c);
    pos = busca_linear(c->elementos, c->tamanho, x, &passos);
    if (pos >= 0)
        printf("  Busca linear : achou na posicao %d com %d comparacao(oes).\n", pos, passos);
    else
        printf("  Busca linear : nao achou (%d comparacao(oes)).\n", passos);

    mostrar("vetor ordenado", ordenado);
    pos = busca_binaria(ordenado->elementos, ordenado->tamanho, x, &passos);
    if (pos >= 0)
        printf("  Busca binaria: achou na posicao %d com %d comparacao(oes).\n", pos, passos);
    else
        printf("  Busca binaria: nao achou (%d comparacao(oes)).\n", passos);

    printf("  Resultado: %d %s a %s.\n", x,
           conjunto_pertence(c, x) ? "PERTENCE" : "NAO PERTENCE", nome);
    conjunto_destruir(ordenado);
}

/* Ordena duas copias do conjunto, uma por metodo, e compara o esforco. */
static void op_ordenacao(Conjunto *c, const char *nome)
{
    int comp_bolha = 0, comp_quick = 0;
    Conjunto *copia_bolha = conjunto_copiar(c);
    Conjunto *copia_quick = conjunto_copiar(c);

    titulo("ORDENACAO");
    printf("  Conjunto %s antes: ", nome);
    conjunto_imprimir(c);
    printf("\n");

    ordenar_bubble_sort(copia_bolha->elementos, copia_bolha->tamanho, &comp_bolha);
    ordenar_quick_sort(copia_quick->elementos, copia_quick->tamanho, &comp_quick);

    printf("  Bubble sort: ");
    conjunto_imprimir(copia_bolha);
    printf("  (%d comparacoes)\n", comp_bolha);
    printf("  Quick sort : ");
    conjunto_imprimir(copia_quick);
    printf("  (%d comparacoes)\n", comp_quick);

    conjunto_ordenar(c);   /* o conjunto original fica ordenado */
    printf("  %s agora esta ordenado; as proximas buscas usam busca binaria.\n", nome);

    conjunto_destruir(copia_bolha);
    conjunto_destruir(copia_quick);
}

static void op_produto(const Conjunto *a, const Conjunto *b)
{
    Relacao *p = produto_cartesiano(a, b);
    titulo("PRODUTO CARTESIANO");
    printf("  A x B = ");
    relacao_imprimir(p);
    printf("\n  |A x B| = |A| * |B| = %d * %d = %d\n",
           conjunto_cardinalidade(a), conjunto_cardinalidade(b), p->tamanho);
    relacao_destruir(p);
}

static void op_relacao(const Relacao *r, const Conjunto *a, const Conjunto *b)
{
    Conjunto *dom, *im;
    Relacao *inv;
    bool de_a_em_b = relacao_valida(r, a, b);
    bool em_a = relacao_valida(r, a, a);

    titulo("RELACAO R");
    printf("  R = ");
    relacao_imprimir(r);
    printf("\n");

    if (!de_a_em_b && !em_a) {
        printf("  R NAO e relacao de A em B nem em A: tem par fora de A x B e de A x A.\n");
        return;
    }
    if (de_a_em_b)
        printf("  R e relacao de A em B (R esta contida em A x B).\n");
    if (em_a)
        printf("  R e relacao em A (R esta contida em A x A).\n");

    dom = relacao_dominio(r);
    im = relacao_imagem(r);
    inv = relacao_inversa(r);
    mostrar("Dominio D(R)", dom);
    mostrar("Imagem Im(R)", im);
    printf("  %-14s = ", "Inversa R^-1");
    relacao_imprimir(inv);
    printf("\n");
    conjunto_destruir(dom);
    conjunto_destruir(im);
    relacao_destruir(inv);

    /* Propriedades so fazem sentido para relacao de A em A. */
    if (em_a) {
        printf("  Propriedades (R como relacao em A):\n");
        sim_nao("Reflexiva?", relacao_reflexiva(r, a));
        sim_nao("Simetrica?", relacao_simetrica(r));
        sim_nao("Antissimetrica?", relacao_antissimetrica(r));
        sim_nao("Transitiva?", relacao_transitiva(r));
        sim_nao("De equivalencia?", relacao_equivalencia(r, a));
        sim_nao("De ordem parcial?", relacao_ordem_parcial(r, a));
    } else {
        printf("  (Reflexiva, simetrica etc. so se analisam com pares de A x A.)\n");
    }
}

static void op_funcao(const Relacao *f, const Conjunto *a, const Conjunto *b)
{
    titulo("FUNCAO f: A -> B");
    mostrar("A (dominio)", a);
    mostrar("B (contradom.)", b);
    funcao_explicar(f, a, b);
}

/* ========================== demonstracao ========================= */

static void demo_funcao(const char *descricao, const int *va, int na,
                        const int *vb, int nb, const int *pares, int npares)
{
    int i;
    Conjunto *a = conjunto_de_vetor(va, na);
    Conjunto *b = conjunto_de_vetor(vb, nb);
    Relacao *f = relacao_criar();

    for (i = 0; i + 1 < npares; i += 2)
        relacao_inserir(f, pares[i], pares[i + 1]);

    printf("\n-- %s --\n", descricao);
    mostrar("A", a);
    mostrar("B", b);
    funcao_explicar(f, a, b);

    conjunto_destruir(a);
    conjunto_destruir(b);
    relacao_destruir(f);
}

static void demonstracao(void)
{
    int va[] = {5, 3, 1, 4};
    int vb[] = {4, 6, 3, 8};
    int vu[] = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10};
    Conjunto *a = conjunto_de_vetor(va, 4);
    Conjunto *b = conjunto_de_vetor(vb, 4);
    Conjunto *u = conjunto_de_vetor(vu, 10);

    printf("############ DEMONSTRACAO ############\n");

    op_uniao(a, b);
    op_interseccao(a, b);
    op_diferenca(a, b);
    op_complementar(a, b, u);
    op_comparacoes(a, b);
    op_busca(a, "A", 4);
    op_ordenacao(a, "A");
    op_busca(a, "A", 2);
    op_produto(a, b);

    /* Relacoes em A x A */
    {
        int vr[] = {1, 2, 3, 4};
        Conjunto *r_a = conjunto_de_vetor(vr, 4);
        Relacao *menor_igual = relacao_criar();
        Relacao *mesma_paridade = relacao_criar();
        int i, j;

        for (i = 1; i <= 4; i++)
            for (j = 1; j <= 4; j++) {
                if (i <= j)
                    relacao_inserir(menor_igual, i, j);
                if (i % 2 == j % 2)
                    relacao_inserir(mesma_paridade, i, j);
            }

        printf("\n-- Relacao 'x <= y' em A = {1, 2, 3, 4} (ordem parcial) --");
        op_relacao(menor_igual, r_a, r_a);
        printf("\n-- Relacao 'x e y tem a mesma paridade' (equivalencia) --");
        op_relacao(mesma_paridade, r_a, r_a);

        relacao_destruir(menor_igual);
        relacao_destruir(mesma_paridade);
        conjunto_destruir(r_a);
    }

    titulo("FUNCOES");
    {
        int a3[] = {1, 2, 3};
        int b3[] = {4, 5, 6};
        int b2[] = {4, 5};
        int a2[] = {1, 2};

        int bij[] = {1, 4, 2, 5, 3, 6};
        int nenhuma[] = {1, 4, 2, 4, 3, 5};
        int sobre[] = {1, 4, 2, 5, 3, 5};
        int inj[] = {1, 4, 2, 6};
        int nao_funcao[] = {1, 4, 1, 5, 2, 6};

        demo_funcao("Bijetora", a3, 3, b3, 3, bij, 6);
        demo_funcao("Nem injetora nem sobrejetora", a3, 3, b3, 3, nenhuma, 6);
        demo_funcao("Sobrejetora, nao injetora", a3, 3, b2, 2, sobre, 6);
        demo_funcao("Injetora, nao sobrejetora", a2, 2, b3, 3, inj, 4);
        demo_funcao("Nao e funcao", a3, 3, b3, 3, nao_funcao, 6);
    }

    conjunto_destruir(a);
    conjunto_destruir(b);
    conjunto_destruir(u);
}

/* ============================== menu ============================= */

static void menu(void)
{
    printf("\n========== OPERACOES COM CONJUNTOS ==========\n");
    printf("  1. Definir conjunto A\n");
    printf("  2. Definir conjunto B\n");
    printf("  3. Definir universo U\n");
    printf("  4. Mostrar A, B e U (e comparacoes)\n");
    printf("  5. Uniao\n");
    printf("  6. Interseccao\n");
    printf("  7. Diferenca\n");
    printf("  8. Complementar\n");
    printf("  9. Buscar elemento (linear x binaria)\n");
    printf(" 10. Ordenar conjunto (bubble sort x quick sort)\n");
    printf(" 11. Produto cartesiano A x B\n");
    printf(" 12. Definir e analisar relacao R (de A em B, ou em A)\n");
    printf(" 13. Definir e classificar funcao f: A -> B\n");
    printf(" 14. Demonstracao completa\n");
    printf("  0. Sair\n");
    printf("Opcao: ");
}

/* Pergunta A ou B e devolve o conjunto escolhido. */
static Conjunto *escolher(Conjunto *a, Conjunto *b, const char **nome)
{
    char linha[MAX_LINHA];
    printf("Qual conjunto (A ou B)? ");
    if (!ler_linha(linha, sizeof linha))
        return NULL;
    if (linha[0] == 'b' || linha[0] == 'B') {
        *nome = "B";
        return b;
    }
    *nome = "A";
    return a;
}

int main(int argc, char *argv[])
{
    char linha[MAX_LINHA];
    int va[] = {1, 2, 3, 4, 5};
    int vb[] = {4, 5, 6, 7};
    int vu[] = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10};
    Conjunto *a, *b, *u;

    if (argc > 1 && strcmp(argv[1], "--demo") == 0) {
        demonstracao();
        return 0;
    }

    /* Valores iniciais, para poder testar sem digitar nada. */
    a = conjunto_de_vetor(va, 5);
    b = conjunto_de_vetor(vb, 4);
    u = conjunto_de_vetor(vu, 10);

    for (;;) {
        int opcao;
        menu();
        if (!ler_linha(linha, sizeof linha))
            break;
        opcao = atoi(linha);

        if (opcao == 0 && linha[0] == '0')
            break;

        switch (opcao) {
        case 1:
            conjunto_destruir(a);
            a = ler_conjunto("A");
            mostrar("A", a);
            break;
        case 2:
            conjunto_destruir(b);
            b = ler_conjunto("B");
            mostrar("B", b);
            break;
        case 3:
            conjunto_destruir(u);
            u = ler_conjunto("U");
            mostrar("U", u);
            break;
        case 4:
            mostrar("A", a);
            mostrar("B", b);
            mostrar("U", u);
            op_comparacoes(a, b);
            break;
        case 5:
            op_uniao(a, b);
            break;
        case 6:
            op_interseccao(a, b);
            break;
        case 7:
            op_diferenca(a, b);
            break;
        case 8:
            op_complementar(a, b, u);
            break;
        case 9: {
            const char *nome = "A";
            Conjunto *c = escolher(a, b, &nome);
            int x[1];
            if (c == NULL)
                break;
            printf("Elemento procurado: ");
            if (!ler_linha(linha, sizeof linha) || extrair_inteiros(linha, x, 1) == 0) {
                printf("Nenhum numero informado.\n");
                break;
            }
            op_busca(c, nome, x[0]);
            break;
        }
        case 10: {
            const char *nome = "A";
            Conjunto *c = escolher(a, b, &nome);
            if (c != NULL)
                op_ordenacao(c, nome);
            break;
        }
        case 11:
            op_produto(a, b);
            break;
        case 12: {
            Relacao *r;
            mostrar("A", a);
            mostrar("B", b);
            r = ler_relacao();
            op_relacao(r, a, b);
            relacao_destruir(r);
            break;
        }
        case 13: {
            Relacao *f;
            mostrar("A", a);
            mostrar("B", b);
            f = ler_relacao();
            op_funcao(f, a, b);
            relacao_destruir(f);
            break;
        }
        case 14:
            demonstracao();
            break;
        default:
            printf("Opcao invalida.\n");
        }
    }

    conjunto_destruir(a);
    conjunto_destruir(b);
    conjunto_destruir(u);
    printf("\nAte mais!\n");
    return 0;
}
