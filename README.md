# Finanças

App de finanças pessoais. Cada pessoa entra com e-mail e senha e vê apenas os próprios dados.

- **Site:** React e Vite, publicado no GitHub Pages a cada envio para `main`.
- **Banco e login:** Supabase. As tabelas estão em `supabase/migrations`.
- **Visual:** cores e medidas em `src/estilo.css`; tons dos cards em `src/cores.ts`; ícones em `src/desenhos.ts` (licenças em `LICENCAS.md`).
- **Ping e backup:** ficam em um repositório privado separado, que consulta e copia o banco sem deixar o projeto gratuito pausar.

## Rodar no computador

```
npm install
npm run dev
```

## Criar um usuário

O app não tem cadastro. No painel do Supabase, abra **Authentication > Users > Add user > Create new user**,
informe e-mail e senha e marque **Auto Confirm User**.

## Segurança

O código é público. Só a chave publicável do Supabase fica aqui; a chave secreta nunca deve entrar no repositório.

## Prévia com dados inventados

`node previa.mjs` gera `previa/index.html`, uma versão do app em um único arquivo. Ela não fala com o Supabase e não pede login.
