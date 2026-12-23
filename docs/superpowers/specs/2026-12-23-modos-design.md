# Modos: transcrever, transcrever + MP3, só MP3

**Por quê:** o MP3 só existia para alimentar outro app de transcrição. Com a transcrição
no próprio site, o texto passa a ser o resultado principal e o MP3 vira opcional.

**Abordagens**
- *Um seletor de três modos (escolhida):* uma escolha só, sem combinação inválida.
- *Interruptores separados:* permitiriam desligar tudo.
- *Só esconder o MP3:* gastaria processamento à toa; a transcrição usa o áudio original.

**Design**
- Seletor entre a área do áudio e "Configurações": `Transcrever` (padrão),
  `Transcrever + MP3`, `Só MP3`. Fica salvo; trocar vale para o próximo áudio.
- Arrastar, escolher, colar e compartilhar começam na hora, nos três modos.
- `Transcrever` não gera MP3. A tela final tem o texto, o original e "Baixar em MP3",
  que converte só quando clicado.
- `Transcrever + MP3` converte, baixa e transcreve. `Só MP3` não mostra transcrição.
- Sem o modelo salvo, os modos com transcrição pedem confirmação antes do download.
- Sem suporte à transcrição no navegador, só `Só MP3` fica disponível.
- "Baixar automaticamente" continua nas configurações e vale nos modos com MP3.
  "Transcrever automaticamente" sai. Quem a tinha desligado migra para `Só MP3`.
- "Restaurar padrão" (seção MP3) não mexe no modo nem em CPU/GPU.

**Fora do escopo:** vários arquivos de uma vez; mudar o encoder ou o modelo.
