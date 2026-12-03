"""
Decorator Pattern for Dynamic Book Add-ons & Pricing Breakdown.
Allows wrapping a BaseBookItem with optional add-ons at runtime without subclass explosion:
- GiftWrapDecorator (+15,000 VND)
- EbookBundleDecorator (+25,000 VND)
- SignedEditionDecorator (+50,000 VND)
"""

from abc import ABC, abstractmethod
from typing import Dict, List


class BookItemComponent(ABC):
    @abstractmethod
    def get_description(self) -> str:
        raise NotImplementedError

    @abstractmethod
    def get_unit_price(self) -> float:
        raise NotImplementedError

    @abstractmethod
    def get_breakdown(self) -> List[Dict[str, object]]:
        raise NotImplementedError


class BaseBookItem(BookItemComponent):
    def __init__(self, title: str, base_price: float):
        self._title = title
        self._base_price = float(base_price)

    def get_description(self) -> str:
        return self._title

    def get_unit_price(self) -> float:
        return self._base_price

    def get_breakdown(self) -> List[Dict[str, object]]:
        return [{"label": f"Sách gốc: {self._title}", "amount": self._base_price}]


class BookItemDecorator(BookItemComponent):
    def __init__(self, wrapped: BookItemComponent):
        self._wrapped = wrapped

    def get_description(self) -> str:
        return self._wrapped.get_description()

    def get_unit_price(self) -> float:
        return self._wrapped.get_unit_price()

    def get_breakdown(self) -> List[Dict[str, object]]:
        return list(self._wrapped.get_breakdown())


class GiftWrapDecorator(BookItemDecorator):
    COST = 15_000.0

    def get_description(self) -> str:
        return f"{self._wrapped.get_description()} + Bọc quà cao cấp"

    def get_unit_price(self) -> float:
        return self._wrapped.get_unit_price() + self.COST

    def get_breakdown(self) -> List[Dict[str, object]]:
        items = self._wrapped.get_breakdown()
        items.append({"label": "Bọc quà cao cấp + thiệp chúc", "amount": self.COST})
        return items


class EbookBundleDecorator(BookItemDecorator):
    COST = 25_000.0

    def get_description(self) -> str:
        return f"{self._wrapped.get_description()} + Ebook PDF/EPUB"

    def get_unit_price(self) -> float:
        return self._wrapped.get_unit_price() + self.COST

    def get_breakdown(self) -> List[Dict[str, object]]:
        items = self._wrapped.get_breakdown()
        items.append({"label": "Bản Ebook PDF/EPUB đi kèm", "amount": self.COST})
        return items


class SignedEditionDecorator(BookItemDecorator):
    COST = 50_000.0

    def get_description(self) -> str:
        return f"{self._wrapped.get_description()} + Ấn bản chữ ký tác giả"

    def get_unit_price(self) -> float:
        return self._wrapped.get_unit_price() + self.COST

    def get_breakdown(self) -> List[Dict[str, object]]:
        items = self._wrapped.get_breakdown()
        items.append({"label": "Ấn bản chữ ký & bookmark kim loại", "amount": self.COST})
        return items


ADDON_REGISTRY = {
    "gift_wrap": {
        "decorator": GiftWrapDecorator,
        "name": "Bọc quà cao cấp",
        "price": GiftWrapDecorator.COST,
    },
    "ebook_bundle": {
        "decorator": EbookBundleDecorator,
        "name": "Kèm bản Ebook PDF/EPUB",
        "price": EbookBundleDecorator.COST,
    },
    "signed_edition": {
        "decorator": SignedEditionDecorator,
        "name": "Ấn bản chữ ký tác giả",
        "price": SignedEditionDecorator.COST,
    },
}


def apply_book_decorators(title: str, base_price: float, addons: List[str]) -> BookItemComponent:
    component: BookItemComponent = BaseBookItem(title, base_price)
    seen = set()
    for addon in addons:
        if addon in ADDON_REGISTRY and addon not in seen:
            seen.add(addon)
            decorator_cls = ADDON_REGISTRY[addon]["decorator"]
            component = decorator_cls(component)
    return component
