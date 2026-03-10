const seedState = {
  categories: [
    { id: 'lanches', label: 'Lanches', hidden: false },
    { id: 'pratos', label: 'Pratos', hidden: false },
    { id: 'bebidas', label: 'Bebidas', hidden: false },
    { id: 'sobremesas', label: 'Sobremesas', hidden: false }
  ],
  menu: [
    {
      id: 'item-1',
      category: 'lanches',
      categoryLabel: 'Lanches',
      title: 'X-Burger Artesanal',
      ingredients: 'Pao brioche, hamburguer bovino 160g, queijo cheddar, tomate e molho da casa.',
      unitPrice: 26.9,
      hidden: false,
      outOfStock: false
    },
    {
      id: 'item-2',
      category: 'lanches',
      categoryLabel: 'Lanches',
      title: 'X-Bacon Supremo',
      ingredients:
        'Pao selado, hamburguer bovino 180g, queijo prato, bacon crocante, cebola caramelizada e molho especial.',
      unitPrice: 31.9,
      hidden: false,
      outOfStock: false
    },
    {
      id: 'item-3',
      category: 'pratos',
      categoryLabel: 'Pratos',
      title: 'Parmegiana de Frango',
      ingredients: 'File de frango empanado, molho de tomate artesanal, queijo gratinado, arroz branco e batata frita.',
      unitPrice: 42,
      hidden: false,
      outOfStock: false
    },
    {
      id: 'item-4',
      category: 'pratos',
      categoryLabel: 'Pratos',
      title: 'Strogonoff de Carne',
      ingredients: 'Tiras de carne, creme de leite, molho especial, arroz branco e batata palha.',
      unitPrice: 38.5,
      hidden: false,
      outOfStock: false
    },
    {
      id: 'item-5',
      category: 'bebidas',
      categoryLabel: 'Bebidas',
      title: 'Suco Natural 500ml',
      ingredients: 'Fruta natural batida na hora e agua filtrada.',
      unitPrice: 11.9,
      hidden: false,
      outOfStock: false
    },
    {
      id: 'item-6',
      category: 'bebidas',
      categoryLabel: 'Bebidas',
      title: 'Refrigerante Lata',
      ingredients: 'Bebida gaseificada em lata 350ml (Coca-Cola, Guarana, Sprite ou Fanta).',
      unitPrice: 6.5,
      hidden: false,
      outOfStock: false
    },
    {
      id: 'item-7',
      category: 'sobremesas',
      categoryLabel: 'Sobremesas',
      title: 'Brownie com Sorvete',
      ingredients: 'Brownie de chocolate, sorvete de creme e calda de chocolate.',
      unitPrice: 18.9,
      hidden: false,
      outOfStock: false
    },
    {
      id: 'item-8',
      category: 'sobremesas',
      categoryLabel: 'Sobremesas',
      title: 'Pudim da Casa',
      ingredients: 'Leite condensado, ovos, leite e calda de caramelo.',
      unitPrice: 12.9,
      hidden: false,
      outOfStock: false
    }
  ],
  orders: [],
  ordersPaused: false,
  ordersOpenTime: '19:00',
  ordersCloseTime: '23:00'
};

module.exports = { seedState };
