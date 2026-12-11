import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { ModalOptionSelect } from '../components/ModalOptionSelect';
import { useCart } from '../context/CartContext';
import type { Category, MenuItem, OptionItem } from '../types';

interface MenuPageProps {
  tableNumber?: number;
}

export const MenuPage: React.FC<MenuPageProps> = ({ tableNumber }) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);

  const {
    totalItemsCount,
    totalAmount,
    lastAddedMessage,
    openCart,
    addItem,
  } = useCart();

  useEffect(() => {
    loadMenu();
  }, []);

  const loadMenu = async () => {
    try {
      const data = await api.getCategories();
      setCategories(data);
      if (data.length > 0) {
        setSelectedCategory(data[0].id);
      }
    } catch (err) {
      console.error('Erro ao carregar cardápio:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = (
    item: MenuItem,
    selectedOptions: OptionItem[],
    notes: string,
    quantity: number
  ) => {
    addItem(item, selectedOptions, notes, quantity);
  };

  const currentCategoryData = categories.find((c) => c.id === selectedCategory);

  return (
    <div className="space-y-6">
      {/* Header & Resumo do Carrinho Global */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 p-4 rounded-xl border border-slate-800 shadow-md">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <span>🍔</span> Cardápio Digital
          </h2>
          <p className="text-xs text-slate-400">
            Personalize os itens desejados e acompanhe seu carrinho antes de enviar para a cozinha
          </p>
        </div>

        {tableNumber !== undefined && (
          <div className="flex items-center gap-3">
            <span className="rounded-lg border border-amber-700/60 bg-amber-950/60 px-3 py-1.5 text-sm font-bold text-amber-200">
              Mesa {tableNumber}
            </span>
            <button
              type="button"
              onClick={openCart}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer"
            >
              🛒 Carrinho ({totalItemsCount})
              {totalAmount > 0 && (
                <span className="ml-2 text-xs text-blue-100 font-mono">
                  • R$ {totalAmount.toFixed(2).replace('.', ',')}
                </span>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Feedback imediato ao adicionar item no carrinho global */}
      {lastAddedMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs text-emerald-200"
        >
          <span>✅ {lastAddedMessage}</span>
          <button
            type="button"
            onClick={openCart}
            className="rounded-lg bg-emerald-500 px-3 py-1 font-semibold text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            Abrir Carrinho
          </button>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-500 text-sm">Carregando itens...</div>
      ) : (
        <>
          {/* Categorias (Pills) */}
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {cat.icon && <span>{cat.icon}</span>}
                  <span>{cat.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                      isSelected ? 'bg-blue-800 text-blue-200' : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {cat.items?.length || 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Grid de Produtos */}
          <div>
            <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider mb-4">
              {currentCategoryData?.name || 'Itens'}
            </h3>

            {!currentCategoryData?.items || currentCategoryData.items.length === 0 ? (
              <p className="text-sm text-slate-500 italic py-8">Nenhum item cadastrado nesta categoria.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {currentCategoryData.items.map((item) => (
                  <div
                    key={item.id}
                    className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition-all flex flex-col justify-between"
                  >
                    <div>
                      {item.imageUrl && (
                        <div className="w-full h-36 mb-3 rounded-lg overflow-hidden bg-slate-800">
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        </div>
                      )}
                      <div className="flex justify-between items-start gap-2">
                        <h4 className="font-bold text-sm text-slate-100">{item.name}</h4>
                        <span className="font-bold text-sm text-emerald-400 font-mono whitespace-nowrap">
                          R$ {item.price.toFixed(2)}
                        </span>
                      </div>
                      {item.description && (
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                      <span className="text-[11px] text-slate-500">
                        {item.optionGroups && item.optionGroups.length > 0
                          ? `${item.optionGroups.length} ${item.optionGroups.length === 1 ? 'grupo opcional' : 'grupos opcionais'}`
                          : 'Com observações'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedItem(item)}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-3 py-1.5 rounded-lg transition-colors cursor-pointer shadow-xs"
                      >
                        Personalizar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <ModalOptionSelect
        key={selectedItem?.id ?? 'no-item'}
        item={selectedItem}
        isOpen={selectedItem !== null}
        onClose={() => setSelectedItem(null)}
        onAddToCart={handleAddToCart}
      />
    </div>
  );
};
