from fastapi import FastAPI

app = FastAPI()

@app.get("/health")
def health():
    return {"data": {"status": "ok"}}