from typing import List, Optional
from pydantic import BaseModel, Field


class BookCreate(BaseModel):
    title: str = Field(..., min_length=2)
    author: str = Field(..., min_length=2)
    category: str = Field(..., min_length=2)
    price: float = Field(..., gt=0)
    stock: int = Field(..., ge=0)
    description: str = ""
    isbn: str = ""
    rating: float = Field(default=4.5, ge=0, le=5)
    cover_color: str = "#2563eb"
    published_year: int = 2024


class BookUpdate(BaseModel):
    title: Optional[str] = None
    author: Optional[str] = None
    category: Optional[str] = None
    price: Optional[float] = Field(default=None, gt=0)
    stock: Optional[int] = Field(default=None, ge=0)
    description: Optional[str] = None
    rating: Optional[float] = Field(default=None, ge=0, le=5)


class StockAdjustmentItem(BaseModel):
    book_id: int
    quantity: int = Field(..., gt=0)


class StockReservationRequest(BaseModel):
    items: List[StockAdjustmentItem]


class PriceQuoteRequest(BaseModel):
    book_id: int
    quantity: int = Field(default=1, gt=0)
    addons: List[str] = Field(default_factory=list)  # gift_wrap, ebook_bundle, signed_edition
