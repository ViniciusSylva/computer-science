CC      = gcc
CFLAGS  = -std=c99 -Wall -Wextra -pedantic -O2 -Iinclude

BIBLIOTECA = src/conjunto.c src/busca.c src/ordenacao.c src/relacao.c src/funcao.c

.PHONY: all demo test clean

all: conjuntos

conjuntos: $(BIBLIOTECA) src/main.c include/*.h
	$(CC) $(CFLAGS) $(BIBLIOTECA) src/main.c -o $@

testes: $(BIBLIOTECA) tests/testes.c include/*.h
	$(CC) $(CFLAGS) $(BIBLIOTECA) tests/testes.c -o $@

demo: conjuntos
	./conjuntos --demo

test: testes
	./testes

clean:
	rm -f conjuntos testes conjuntos.exe testes.exe
