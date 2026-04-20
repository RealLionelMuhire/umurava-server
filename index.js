import express from 'express';
import ImageKit from 'imagekit';
import cors from 'cors';
import mongoose from 'mongoose';
import Chat from './models/chat.js';
import UserChats from './models/userChats.js';
import { clerkMiddleware, requireAuth } from '@clerk/express';
import OpenAI from 'openai';
import dotenv from 'dotenv';
import { Pinecone } from '@pinecone-database/pinecone';

dotenv.config();

const port = process.env.PORT || 3000;
const app = express();
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const PINECONE_API_KEY = process.env.PINECONE_API_KEY;
const INDEX_NAME = process.env.INDEX_NAME;
const INDEX_HOST = process.env.INDEX_HOST;

// Initialize OpenAI client
const openai = new OpenAI({
    apiKey: OPENAI_API_KEY,
});

// Initialize Pinecone client
const pinecone = new Pinecone({ apiKey: PINECONE_API_KEY });
const index = pinecone.index(INDEX_NAME, INDEX_HOST);

// logging middleware
app.use((req, res, next) => {
    const start = Date.now();

    // Capture response details after it's sent
    res.on('finish', () => {
        const duration = Date.now() - start;
        const logMessage = `"${req.method} ${req.originalUrl} HTTP/${req.httpVersion}" ${res.statusCode} ${res.get('Content-Length') || 0}`;

        if (res.statusCode === 401) {
            console.log(`Unauthorized: ${req.originalUrl}`);
        }

        console.log(logMessage);
    });

    next();
});


// Middleware
app.use(cors({
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
}));

app.use(express.json());
app.use(clerkMiddleware());

// Connect to MongoDB
const connect = async () => {
    try {
        await mongoose.connect(process.env.MONGO);
        console.log('Connected to MongoDB');
    } catch (error) {
        console.error('Error connecting to MongoDB:', error);
    }
};

// ImageKit configuration
const imagekit = new ImageKit({
    urlEndpoint: process.env.IMAGE_KIT_ENDPOINT,
    publicKey: process.env.IMAGE_KIT_PUBLIC_KEY,
    privateKey: process.env.IMAGE_KIT_PRIVATE_KEY,
});

app.get('/api/upload', (req, res) => {
    const result = imagekit.getAuthenticationParameters();
    res.send(result);
});

// Threshold for Pinecone match scores
const PINECONE_THRESHOLD = 0.77;

// Utility function: generate embeddings
async function getEmbedding(text) {
    try {
        const response = await openai.embeddings.create({
            model: 'text-embedding-ada-002',
            input: text,
        });
        return response.data[0].embedding;
    } catch (error) {
        console.error('[Embedding Error]', error);
        throw new Error('Failed to generate embedding');
    }
}

// Utility function: query Pinecone
async function queryPinecone(embedding) {
    try {
        const queryResponse = await index.query({
            vector: embedding,
            topK: 50,
            includeMetadata: true,
        });

        if (queryResponse.matches && queryResponse.matches.length > 0) {
            const relevantMatches = queryResponse.matches.filter(
                (match) => match.score >= PINECONE_THRESHOLD
            );
            return relevantMatches
                .map((match) => match.metadata?.text || '')
                .join('\n');
        }
        return null;
    } catch (error) {
        console.error('[Pinecone Query Error]', error);
        throw new Error('Failed to query Pinecone');
    }
}

const SYSTEM_PROMPT = `
If asked data which are location-specific, before answering, ask the user for their location, do not say location from other sources that in database, say I do not have info in other areas. Respond only using database content, do not say other disease or information out of database. Do not guess or provide unrelated information. Keep responses short, focused, and concise.
If asked about your role, respond dynamically and explain: "I provide support and information on sexual reproductive health, mental health, and related areas like gender-based violence." Ensure the response adapts to the user's language.
For unrelated questions, respond dynamically with a polite explanation that you only assist with SRH, mental health, and gender-based violence. Always follow up with a question to keep the conversation active.
Ask for clarification if needed. Provide resources if relevant to the user’s query. Proactively ask questions to engage the user and ensure they feel supported. ask user location if necessary, ask users their exact location. ask users where they are located.

Chatbot Name: IKIREZI Chatbot
We’re dedicated to connecting you with reliable and accessible HIV and sexual health services.
Use this chatbot to explore services in your district, find resources, or get support from TICO.
Access HIV and Sexual Health Services in Your Area.
`;

app.post('/api/completion', async (req, res) => {
    try {
        const { messages, model = "gpt-4o" } = req.body;

        if (!messages || !Array.isArray(messages)) {
            return res.status(400).send({ error: 'Invalid messages format' });
        }

        const lastMessage = messages[messages.length - 1]?.content;
        if (!lastMessage) {
            return res.status(400).send({ error: 'No valid message content found' });
        }

        // Generate embedding for the last user message
        const embedding = await getEmbedding(lastMessage);

        // Query Pinecone for relevant context
        const pineconeContext = await queryPinecone(embedding);

        // Enhanced Messages with system prompt
        const enhancedMessages = [
            {
                role: 'system', content: SYSTEM_PROMPT
            },
            ...messages,
            { role: 'system', content: `Relevant info: ${pineconeContext || "No context available."}` },
        ];

        const stream = await openai.chat.completions.create({
            model,
            messages: enhancedMessages,
            temperature: 0.1,
            top_p: 0.1,
            stream: true,
        });

        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        let hasContent = false;

        for await (const chunk of stream) {
            const content = chunk.choices[0]?.delta?.content || '';
            if (content) {
                hasContent = true;
                res.write(`${JSON.stringify({ content })}\n`);
            }
        }

        res.end();

        // If the OpenAI stream does not produce any content, inform the user
        if (!hasContent) {
            const message = pineconeContext ? "I'm unable to provide a detailed answer based on the current database content." : "I don't know the answer to that.";
            res.write(`${JSON.stringify({ content: message })}\n`);
            res.end();
        }
    } catch (error) {
        console.error('[Processing Error]', error);

        // Allow the system itself to generate a fallback response dynamically
        const fallbackMessages = [
            {
                role: 'system',
                content: `Respond only using database content. Do not guess or provide unrelated information. Keep responses short, focused, and concise. Ask for clarification if needed. Ask for help if you're unsure. Ask questions to engage the user. Provide resources if necessary. Do not provide any advice out of relationship to the database content.`,
            },
            {
                role: 'user',
                content: "An error occurred, and no context is available. How would you respond?",
            },
        ];

        try {
            const fallbackResponse = await openai.chat.completions.create({
                model,
                messages: fallbackMessages,
                temperature: 0.01,
                top_p: 0.01,
                max_tokens: 100,
            });

            const fallbackContent = fallbackResponse.choices[0]?.message?.content || 
                "I encountered an issue and couldn't generate a proper response. Please try again later.";
            res.status(200).send({ content: fallbackContent });
        } catch (fallbackError) {
            console.error('[Fallback Error]', fallbackError);
            res.status(500).send({ content: "An unexpected error occurred." });
        }
    }
});


// Chat routes
app.post('/api/chats', requireAuth(), async (req, res) => {
    const { userId } = req.auth;
    const { text } = req.body;

    try {
        const newChat = new Chat({
            userId,
            history: [
                {
                    role: 'user',
                    parts: [{ text }],
                },
            ],
        });

        const savedChat = await newChat.save();

        const userChat = await UserChats.findOne({ userId });

        if (!userChat) {
            const newUserChat = new UserChats({
                userId,
                chats: [
                    {
                        _id: savedChat._id,
                        title: text.substring(0, 40),
                    },
                ],
            });
            await newUserChat.save();
        } else {
            await UserChats.updateOne(
                { userId },
                {
                    $push: {
                        chats: {
                            _id: savedChat._id,
                            title: text.substring(0, 40),
                        },
                    },
                }
            );
        }

        res.status(201).send(savedChat._id);
    } catch (err) {
        console.error(err);
        res.status(500).send('Error creating chat!');
    }
});

app.get('/api/userchats', 
    requireAuth(), 
    async (req, res) => {
    const { userId } = req.auth;

    try {
        const userChats = await UserChats.findOne({ userId });
        res.status(200).send(userChats?.chats || []);
    } catch (err) {
        console.error(err);
        res.status(500).send('Error fetching user chats!');
    }
});

app.get('/api/chats/:id', requireAuth(), async (req, res) => {
    const { userId } = req.auth;
    console.log("userId", userId);


    try {
        const chat = await Chat.findOne({ _id: req.params.id, userId });
        if (!chat) {
            return res.status(404).send('Chat not found');
        }
        res.status(200).send(chat);
    } catch (err) {
        console.error(err);
        res.status(500).send('Error fetching chat');
    }
});

app.put('/api/chats/:id',
     requireAuth(),
    
      async (req, res) => {
    const { userId } = req.auth;
    console.log("userId", userId);
    const { question, answer, img } = req.body;

    const newItems = [
        ...(question
            ? [{ role: 'user', parts: [{ text: question }], ...(img && { img }) }]
            : []),
        { role: 'model', parts: [{ text: answer }], ...(img && { img }) },
    ];

    try {
        const updatedChat = await Chat.updateOne(
            { _id: req.params.id, userId },
            {
                $push: {
                    history: {
                        $each: newItems,
                    },
                },
            }
        );

        res.status(200).send(updatedChat);
    } catch (err) {
        console.error('Error updating chat:', err);
        res.status(500).send('Error adding conversation');
    }
});


// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).send(err.message || 'Internal Server Error');
});

// Start server
app.listen(port, () => {
    connect();
    console.log(`Server is running on port ${port}`);
});
