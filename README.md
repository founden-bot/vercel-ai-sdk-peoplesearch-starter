# People search in an AI SDK chat

A Next.js chat that finds people from a plain description, and asks before it spends credits. Built on the AI SDK 7 and [`peoplesearch-ai-sdk`](https://www.npmjs.com/package/peoplesearch-ai-sdk).

```bash
npm install
cp .env.example .env.local   # a PeopleSearch.im key, and a key for your model
npm run dev
```

- `app/api/chat/route.ts`: the model with the people and company tools. Searching runs at once. Opening a person or finding an email waits for the user's yes. Put your own sign-in in front of it before you go live.
- `app/page.tsx`: the chat, with the yes and no buttons.
- `package/`: the source of `peoplesearch-ai-sdk` and its tests. They run on AI SDK 5, 6 and 7.

A PeopleSearch.im key is free and comes with 10 credits: https://peoplesearch.im/developers#api-keys

Rather have a ready search screen than a chat? One command adds it to a Next.js app: https://peoplesearch.im/developers/embed

## License

MIT
