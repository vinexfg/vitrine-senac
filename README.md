# Vitrine Senac

Uma página inicial e três demonstrações com dados fictícios. A vitrine usa as interfaces do NexusCoreERP, do Backup Restore Checker e da versão registrada no Git do Green Signal.

## Apresentar na máquina

1. Copie a pasta inteira para o computador da apresentação com Node.js instalado.
2. Na pasta `Vitrine-Senac`, execute `npm start`. Nenhuma instalação de pacotes é necessária.
3. Abra [a vitrine local](http://127.0.0.1:8765/). Os três painéis aceitam o código de demonstração **1010** e usam as animações dos projetos. O Nexus apresenta a abertura em partículas antes do formulário original.

Os dados e os arquivos ficam no repositório. A vitrine funciona offline depois de iniciar o servidor local. O código 1010 é uma interação visual da demonstração. O Nexus e o Green Signal permitem consultar os exemplos, e o Backup simula testes de restauração no navegador.

## GitHub Pages

Suba a pasta como um único repositório. Nas configurações do GitHub Pages, selecione **Deploy from a branch** e publique a pasta **/docs** da branch padrão. A vitrine usa caminhos relativos para abrir na URL do repositório. O servidor local fica fora da pasta publicada.

Antes da apresentação, abra o link em uma janela nova e experimente os dois logins. Se o sistema estiver com a preferência de movimento reduzido ligada, os logins usam as versões abreviadas dos efeitos.
