// Entrada do app. Se algum módulo falhar ao carregar, mostra o erro na tela
// em vez de fechar o app sem explicação.
const React = require('react');
const { AppRegistry, ScrollView, Text, Platform } = require('react-native');

function showStartupError(error) {
  try {
    require('expo-splash-screen').hideAsync();
  } catch {}
  const message = String((error && (error.stack || error.message)) || error);
  const Screen = () =>
    React.createElement(
      ScrollView,
      { style: { flex: 1, backgroundColor: '#F5F6FA' }, contentContainerStyle: { padding: 24, paddingTop: 64 } },
      React.createElement(Text, { style: { fontSize: 20, fontWeight: '700', color: '#14162B' } }, 'O Slovo não conseguiu abrir'),
      React.createElement(
        Text,
        { style: { fontSize: 15, color: '#555A72', marginTop: 8 } },
        'Tire um print desta tela e envie para o suporte. Os seus dados continuam no celular.',
      ),
      React.createElement(Text, { selectable: true, style: { fontSize: 12, color: '#B91C1C', marginTop: 16, fontFamily: Platform.OS === 'android' ? 'monospace' : undefined } }, message),
    );
  AppRegistry.registerComponent('main', () => Screen);
}

try {
  // Carrega a estrutura principal aqui, dentro do try: um erro em qualquer módulo aparece na tela.
  require('./src/app/_layout');
  require('expo-router/entry');
} catch (error) {
  showStartupError(error);
}
