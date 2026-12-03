"""
Book Catalog Microservice (Port 8002).
Design Patterns:
- Repository Pattern: IBookRepository -> SQLiteBookRepository
- Builder Pattern: BookQueryBuilder for dynamic SQL filtering & sorting
- Decorator Pattern: BaseBookItem -> GiftWrapDecorator, EbookBundleDecorator, SignedEditionDecorator
"""

import os
from typing import Optional
from fastapi import FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware

from services.book_service.decorators import ADDON_REGISTRY, apply_book_decorators
from services.book_service.models import BookCreate, BookUpdate, PriceQuoteRequest, StockReservationRequest
from services.book_service.repository import SQLiteBookRepository

DB_PATH = os.getenv("BOOK_DB_PATH", os.path.join("data", "books.db"))

app = FastAPI(title="BookVerse Book Catalog Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

book_repo = SQLiteBookRepository(DB_PATH)


@app.get("/health")
def health():
    return {
        "service": "book-service",
        "status": "UP",
        "port": 8002,
        "database": os.path.basename(DB_PATH),
        "patterns": [
            "Repository (SQLiteBookRepository)",
            "Builder (BookQueryBuilder)",
            "Decorator (GiftWrap, EbookBundle, SignedEdition)",
        ],
    }


@app.get("/books")
def list_books(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    min_price: Optional[float] = Query(default=None),
    max_price: Optional[float] = Query(default=None),
    in_stock: bool = Query(default=False),
    sort: Optional[str] = Query(default=None),
):
    books = book_repo.query(
        search=search,
        category=category,
        min_price=min_price,
        max_price=max_price,
        in_stock=in_stock,
        sort=sort,
    )
    return {
        "books": books,
        "total": len(books),
        "categories": book_repo.get_categories(),
        "addons": [
            {"code": k, "name": v["name"], "price": v["price"]}
            for k, v in ADDON_REGISTRY.items()
        ],
    }


@app.get("/books/addons")
def list_addons():
    return {
        "addons": [
            {"code": k, "name": v["name"], "price": v["price"]}
            for k, v in ADDON_REGISTRY.items()
        ]
    }


@app.get("/books/{book_id}")
def get_book(book_id: int):
    book = book_repo.get_by_id(book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Không tìm thấy sách.")
    return book


@app.post("/books", status_code=status.HTTP_201_CREATED)
def create_book(req: BookCreate):
    return book_repo.create(req.model_dump())


@app.put("/books/{book_id}")
def update_book(book_id: int, req: BookUpdate):
    updated = book_repo.update(book_id, req.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Không tìm thấy sách để cập nhật.")
    return updated


@app.delete("/books/{book_id}")
def delete_book(book_id: int):
    if not book_repo.delete(book_id):
        raise HTTPException(status_code=404, detail="Không tìm thấy sách để xóa.")
    return {"deleted": True, "book_id": book_id}


@app.post("/books/quote")
def calculate_book_quote(req: PriceQuoteRequest):
    """Demonstrates Decorator Pattern: dynamically wraps book item with selected add-ons."""
    book = book_repo.get_by_id(req.book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Không tìm thấy sách.")
    decorated = apply_book_decorators(book["title"], book["price"], req.addons)
    unit_price = decorated.get_unit_price()
    return {
        "book_id": book["id"],
        "title": book["title"],
        "decorated_description": decorated.get_description(),
        "base_price": book["price"],
        "unit_price": unit_price,
        "quantity": req.quantity,
        "line_total": unit_price * req.quantity,
        "breakdown": decorated.get_breakdown(),
        "pattern_applied": "Decorator Pattern",
    }


@app.post("/books/reserve")
def reserve_stock(req: StockReservationRequest):
    items = [item.model_dump() for item in req.items]
    ok, message, reserved_books = book_repo.reserve_stock(items)
    if not ok:
        raise HTTPException(status_code=409, detail=message)
    return {"reserved": True, "message": message, "books": reserved_books}


@app.post("/books/release")
def release_stock(req: StockReservationRequest):
    items = [item.model_dump() for item in req.items]
    book_repo.release_stock(items)
    return {"released": True, "message": "Đã hoàn trả tồn kho (Saga Compensation)."}
