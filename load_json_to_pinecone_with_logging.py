#!/usr/bin/env python3
import json
import logging
from langchain_openai.embeddings import OpenAIEmbeddings
from dotenv import load_dotenv
import os
from pinecone import Pinecone

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler("qa_data_loader.log"),  # Logs to a file
        logging.StreamHandler()  # Logs to the console
    ]
)

# Load environment variables
load_dotenv()

# Fetch keys from environment variables
OPENAI_API_KEY = os.getenv('OPENAI_API_KEY')
PINECONE_API_KEY = os.getenv('PINECONE_API_KEY')
PINECONE_ENVIRONMENT = os.getenv('PINECONE_ENVIRONMENT')
INDEX_NAME = "ticochatbot-srhr"

def main():
    try:
        # Check environment variables
        if not (OPENAI_API_KEY and PINECONE_API_KEY and PINECONE_ENVIRONMENT):
            logging.error("One or more environment variables are missing. Please set OPENAI_API_KEY, PINECONE_API_KEY, and PINECONE_ENVIRONMENT.")
            raise EnvironmentError("Missing required environment variables.")

        # Load JSON data
        json_file_path = "qa_data.json"  # Update with your file path
        logging.info("Loading JSON data from %s...", json_file_path)
        try:
            with open(json_file_path, "r") as f:
                qa_data = json.load(f)
        except (json.JSONDecodeError, FileNotFoundError) as e:
            logging.error("Failed to load JSON file: %s", e)
            raise

        logging.info("Loaded %d Q&A pairs from JSON.", len(qa_data))

        # Extract questions, answers, and metadata
        texts = []
        metadata_list = []
        for entry in qa_data:
            question = entry.get("question", "")
            answer = entry.get("answer", "")
            metadata = entry.get("metadata", {})

            # Concatenate question and answer for embeddings
            combined_text = f"Q: {question}\nA: {answer}"
            texts.append(combined_text)
            metadata_list.append(metadata)

        # Generate embeddings
        logging.info("Generating embeddings...")
        try:
            embeddings = OpenAIEmbeddings(openai_api_key=OPENAI_API_KEY)
        except Exception as e:
            logging.error("Failed to initialize OpenAI embeddings: %s", e)
            raise

        # Initialize Pinecone
        logging.info("Initializing Pinecone...")
        try:
            pc = Pinecone(api_key=PINECONE_API_KEY, environment=PINECONE_ENVIRONMENT)
        except Exception as e:
            logging.error("Failed to initialize Pinecone: %s", e)
            raise

        # Access the Pinecone index
        logging.info("Accessing the Pinecone index: %s", INDEX_NAME)
        try:
            if INDEX_NAME not in pc.list_indexes().names():
                logging.error("Index %s does not exist. Please create it first.", INDEX_NAME)
                raise ValueError(f"Index {INDEX_NAME} does not exist.")
            index = pc.Index(name=INDEX_NAME)
        except Exception as e:
            logging.error("Failed to access Pinecone index: %s", e)
            raise

        # Store embeddings in Pinecone manually
        logging.info("Storing embeddings in Pinecone manually...")
        try:
            # Generate embeddings for each text and prepare the records for upsertion
            records = []
            for text, metadata in zip(texts, metadata_list):
                vector = embeddings.embed_query(text)  # Generate embedding for the text
                record = {
                    "id": f"record-{len(records) + 1}",  # Create a unique ID for each record
                    "values": vector,  # Embedding values
                    "metadata": metadata  # Include metadata
                }
                records.append(record)

            # Upsert records to Pinecone
            index.upsert(items=records)
        except Exception as e:
            logging.error("Failed to store data in Pinecone: %s", e)
            raise

        logging.info("Data has been successfully indexed in Pinecone.")

    except Exception as e:
        logging.critical("An unexpected error occurred: %s", e)
        raise

if __name__ == "__main__":
    main()
