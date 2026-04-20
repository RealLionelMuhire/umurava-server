#!/usr/bin/env python3
from langchain_community.document_loaders import UnstructuredPDFLoader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_openai.embeddings import OpenAIEmbeddings
from dotenv import load_dotenv
import os
from pinecone import Pinecone, ServerlessSpec

# Load environment variables
load_dotenv()

# Fetch keys from environment variables
OPENAI_API_KEY = os.getenv('OPENAI_API_KEY')
PINECONE_API_KEY = os.getenv('PINECONE_API_KEY')
PINECONE_ENVIRONMENT = os.getenv('PINECONE_ENVIRONMENT')
INDEX_NAME = "ticochatbot-srhr"

def main():
    # Load PDF using UnstructuredPDFLoader
    print("Loading data from PDF...")
    loader = UnstructuredPDFLoader("../New_Chatbot_resources1.pdf")  # Update with your new file path
    data = loader.load()

    print(f'Loaded {len(data)} document(s) from the PDF.')
    print(f'Sample content: {data[0].page_content[:200]}')

    # Split data into smaller chunks
    print("Splitting data into smaller chunks...")
    text_splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)
    texts = text_splitter.split_documents(data)
    print(f'Created {len(texts)} chunks from the document.')

    # Generate embeddings
    print("Generating embeddings...")
    embeddings = OpenAIEmbeddings(openai_api_key=OPENAI_API_KEY)

    # Initialize Pinecone
    print("Initializing Pinecone...")
    pc = Pinecone(api_key=PINECONE_API_KEY)

    # Check if the index exists; create it if it doesn't
    if INDEX_NAME not in pc.list_indexes().names():
        pc.create_index(
            name=INDEX_NAME,
            dimension=1536,
            metric='cosine',
            spec=ServerlessSpec(
                cloud='aws',  # Update based on your Pinecone environment
                region=PINECONE_ENVIRONMENT  # Use your specific Pinecone environment
            )
        )
    print("Accessing the index...")
    index = pc.Index(name=INDEX_NAME)

    # Fetch existing IDs to avoid overwriting
    print("Fetching existing IDs from the index...")
    response = index.fetch(ids=[str(i) for i in range(100)])  # Example range for existing IDs
    existing_ids = {item['id'] for item in response.get('vectors', {}).values()}

    # Prepare documents for embedding
    documents_content = [text.page_content for text in texts]
    embeddings_list = embeddings.embed_documents(documents_content)  # Embed documents in bulk

    # Store embeddings in Pinecone using unique IDs
    print("Storing new embeddings in Pinecone...")
    for i, embedding in enumerate(embeddings_list):
        doc_id = f"doc_{len(existing_ids) + i}"  # Generate unique IDs
        if doc_id not in existing_ids:  # Avoid duplicates
            index.upsert(vectors=[(doc_id, embedding)])

    print("New data has been successfully added to the Pinecone index.")

if __name__ == "__main__":
    main()
