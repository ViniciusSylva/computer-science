# Operações com Conjuntos em C

Implementação em C (C99) das principais operações da teoria dos conjuntos,
de relações e de funções, com métodos de **busca** e de **ordenação**.

| Tema | O que o programa faz |
|---|---|
| União | `A ∪ B` |
| Intersecção | `A ∩ B` (e avisa quando os conjuntos são disjuntos) |
| Diferença | `A − B`, `B − A` e a diferença simétrica `A △ B` |
| Complementar | `A' = U − A`, em relação a um universo `U` |
| Relação | produto cartesiano, domínio, imagem, inversa e as propriedades reflexiva, simétrica, antissimétrica e transitiva (equivalência e ordem parcial) |
| Função | diz se a relação é função e se é **injetora**, **sobrejetora** e **bijetora**, explicando o motivo de cada resposta; calcula a inversa da bijetora |
| Busca | busca **linear** e busca **binária**, com a contagem de comparações |
| Ordenação | **bubble sort** e **quick sort**, com a contagem de comparações |

## Estrutura

```
.
├── include/            # cabeçalhos (.h): a "interface" de cada módulo
│   ├── conjunto.h      # TAD Conjunto e operações entre conjuntos
│   ├── busca.h         # busca linear e binária
│   ├── ordenacao.h     # bubble sort e quick sort
│   ├── relacao.h       # pares ordenados, relações e propriedades
│   └── funcao.h        # função, injetora, sobrejetora, bijetora
├── src/                # implementações (.c) e o programa principal
├── tests/testes.c      # 67 verificações automáticas
├── docs/               # material de estudo e saída de exemplo
└── Makefile
```

## Como compilar e rodar

É preciso ter o `gcc` instalado (no Windows, pelo MinGW/MSYS2 ou pelo WSL).

```bash
make            # compila o programa ./conjuntos
./conjuntos     # abre o menu interativo
make demo       # roda a demonstração com exemplos prontos
make test       # roda os testes automáticos
make clean      # apaga os executáveis
```

Sem `make`:

```bash
gcc -std=c99 -Wall -Wextra -Iinclude src/*.c -o conjuntos
gcc -std=c99 -Wall -Wextra -Iinclude src/conjunto.c src/busca.c src/ordenacao.c src/relacao.c src/funcao.c tests/testes.c -o testes
```

No menu, os elementos podem ser digitados como `1 2 3`, `1,2,3` ou `{1, 2, 3}`,
e os pares de uma relação como `(1,4) (2,5)` ou `1 4 2 5`.

## Exemplo de saída

```
==== UNIAO ====
  A              = {5, 3, 1, 4}
  B              = {4, 6, 3, 8}
  A uniao B      = {1, 3, 4, 5, 6, 8}

==== BUSCA ====
  Procurando 4 em A.
  vetor          = {5, 3, 1, 4}
  Busca linear : achou na posicao 3 com 4 comparacao(oes).
  vetor ordenado = {1, 3, 4, 5}
  Busca binaria: achou na posicao 2 com 2 comparacao(oes).

-- Sobrejetora, nao injetora --
  A              = {1, 2, 3}
  B              = {4, 5}
  f = {(1, 4), (2, 5), (3, 5)}
  E funcao: cada elemento de A tem exatamente uma imagem.
  NAO e injetora: 5 e imagem de mais de um elemento.
  E sobrejetora: a imagem e todo o contradominio B.
  NAO e bijetora (precisa ser injetora E sobrejetora).
```

A saída completa da demonstração está em [`docs/saida-da-demonstracao.txt`](docs/saida-da-demonstracao.txt).

## Decisões de implementação

- **Representação.** O conjunto é um vetor dinâmico de `int` que dobra de
  tamanho quando enche. Elemento repetido não entra, porque conjunto não tem
  repetição.
- **Busca adaptativa.** O conjunto sabe se está ordenado (campo `ordenado`).
  Se está, `conjunto_pertence` usa a busca binária, O(log n); senão, a busca
  linear, O(n). Inserir um valor menor que o último desliga a marca; ordenar
  liga de novo.
- **Operações pela definição.** União, intersecção, diferença e complementar
  seguem ao pé da letra a definição matemática (`x ∈ A e x ∉ B`, etc.), para
  o código servir de material de estudo. O resultado sai ordenado pelo quick sort.
- **Complementar.** Só existe quando `A ⊆ U`; caso contrário a função
  devolve `NULL` e o programa avisa.
- **Função como relação.** Uma função `f: A → B` é guardada como o conjunto de
  pares `(x, f(x))`. Ela é função quando cada elemento de A aparece em
  exatamente um par.

> Observação: o termo correto é **sobrejetora** (ou sobrejetiva). "Subjetora"
> é uma grafia comum, mas errada.

## Material de estudo

O PDF [`docs/estudo-conjuntos-relacoes-funcoes.pdf`](docs/estudo-conjuntos-relacoes-funcoes.pdf) traz os conceitos, as propriedades, exemplos
resolvidos, exercícios com gabarito e os trechos de código comentados.
