

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, delete, asc, func, case, literal
from datetime import datetime, timedelta, timezone

from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.review import Review

router = APIRouter()

@router.get(
    "/trending_restaurants",
    response_model= list,
    summary="Top 3 restaurants",
)
async def get_trending_restaurants(
    db: AsyncSession = Depends(get_session),
):
    hace_30_dias = datetime.now(timezone.utc) - timedelta(days=30)
    
    subq = (
    select(
        Review.restaurant_id,
        func.count(Review.id).label("total_reviews")
    )
    .where(
        and_(
            Review.restaurant_id.is_not(None),
            Review.created_at >= hace_30_dias
        )
    )
    .group_by(Review.restaurant_id)
    ).subquery()

    # Consulta principal: máxima cantidad
    result = await db.execute(
        select(func.max(subq.c.total_reviews))
    )
    
    max_reviews = result.scalar()
    score_expr = ((func.count(Review.id)/max_reviews)*5 + func.avg(Review.rating)).label("score")

    result = await db.execute(
        select(
            Review.restaurant_id,
            func.count(Review.id).label("total_reviews"),
            func.avg(Review.rating).label("avg_rating"),
            score_expr
        )
        .where(
            and_(
            Review.restaurant_id.is_not(None),
            Review.created_at >= hace_30_dias
        )
        )
        .group_by(Review.restaurant_id)
        .order_by(score_expr.desc())   # ordenar por score
        .limit(3)                      # top 3
    )

    # top3 = result.all()
    rows = [dict(row._mapping) for row in result.all()]
    return rows
    
@router.get(
    "/trending_tours",
    response_model= list,
    summary="Top 3 tours",
)
async def get_trending_tours(
    db: AsyncSession = Depends(get_session),
):
    
    hace_30_dias = datetime.now(timezone.utc) - timedelta(days=30)

    subq = (
    select(
        Review.tour_id,
        func.count(Review.id).label("total_reviews")
    )
    .where(
        and_(
            Review.tour_id.is_not(None),
            Review.created_at >= hace_30_dias
        )
    )
    .group_by(Review.tour_id)
    ).subquery()

    # Consulta principal: máxima cantidad
    result = await db.execute(
        select(func.max(subq.c.total_reviews))
    )
    
    max_reviews = result.scalar()
    score_expr = ((func.count(Review.id)/max_reviews)*5 + func.avg(Review.rating)).label("score")

    result = await db.execute(
        select(
            Review.tour_id,
            func.count(Review.id).label("total_reviews"),
            func.avg(Review.rating).label("avg_rating"),
            score_expr
        )
        .where(
            and_(
            Review.tour_id.is_not(None),
            Review.created_at >= hace_30_dias
        )
        )
        .group_by(Review.tour_id)
        .order_by(score_expr.desc())   # ordenar por score
        .limit(3)                      # top 3
    )

    # top3 = result.all()
    rows = [dict(row._mapping) for row in result.all()]
    return rows
    
@router.get(
    "/trending",
    response_model= list,
    summary="Top 3 establishments",
)
async def get_total_trending(
    db: AsyncSession = Depends(get_session),
):
    
    hace_30_dias = datetime.now(timezone.utc) - timedelta(days=30)

    # Clave dinámica: tour_id si existe, sino restaurant_id
    group_key = case(
        (Review.tour_id.is_not(None), Review.tour_id),
        else_=Review.restaurant_id
    ).label("item_id")

    # Tipo del item
    type_key = case(
        (Review.tour_id.is_not(None), literal("tour")),
        else_=literal("restaurant")
    ).label("item_type")

    # Subquery para obtener max_reviews
    subq = (
        select(
            group_key.label("gid"),
            func.count(Review.id).label("total_reviews")
        )
        .where(Review.created_at >= hace_30_dias)
        .group_by(group_key)
    ).subquery()

    result = await db.execute(
        select(func.max(subq.c.total_reviews))
    )
    max_reviews = result.scalar()
    max_reviews = max_reviews or 1 

    score_expr = (
        ((func.count(Review.id) / max_reviews) * 5) + func.avg(Review.rating)
    ).label("score")

    q = (
        select(
            group_key,
            type_key,
            func.count(Review.id).label("total_reviews"),
            func.avg(Review.rating).label("avg_rating"),
            score_expr
        )
        .where(Review.created_at >= hace_30_dias)
        .group_by(group_key, type_key)
        .order_by(score_expr.desc())
        .limit(3)
    )

    result = await db.execute(q)
    rows = [dict(row) for row in result.mappings().all()]
    return rows