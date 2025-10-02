const { query } = require("../config/database");
const express = require('express'); 
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();


// @route   GET /api/categories
// @desc    Get all categories with subcategories and product counts
// @access  Public
router.get('/', asyncHandler(async (req, res) => {
  const result = await query(`
    SELECT 
      c.id, 
      c.name, 
      c.slug, 
      c.description,
      COUNT(DISTINCT p.id) as product_count,
      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'id', sc.id,
              'name', sc.name,
              'slug', sc.slug,
              'product_count', (
                SELECT COUNT(*) 
                FROM products p2 
                WHERE p2.subcategory_id = sc.id AND p2.active = true
              )
            )
          )
          FROM subcategories sc 
          WHERE sc.category_id = c.id
        ),
        '[]'::json
      ) as subcategories
    FROM categories c
    LEFT JOIN products p ON c.id = p.category_id AND p.active = true
    GROUP BY c.id, c.name, c.slug, c.description
    ORDER BY c.name
  `);

  res.json({
    success: true,
    categories: result.rows.map(category => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      productCount: parseInt(category.product_count) || 0,
      subcategories: category.subcategories || []
    }))
  });
}));

// @route   GET /api/categories/search
// @desc    Search categories by name
// @access  Public
router.get('/search', asyncHandler(async (req, res) => {
  const { q } = req.query;
  
  if (!q || q.length < 2) {
    return res.json({ 
      success: true,
      categories: [] 
    });
  }

  const result = await query(`
    SELECT 
      c.id, 
      c.name, 
      c.slug, 
      c.description,
      COUNT(DISTINCT p.id) as product_count,
      json_agg(
        DISTINCT json_build_object(
          'id', sc.id,
          'name', sc.name,
          'slug', sc.slug
        )
      ) FILTER (WHERE sc.id IS NOT NULL) as subcategories
    FROM categories c
    LEFT JOIN subcategories sc ON c.id = sc.category_id
    LEFT JOIN products p ON c.id = p.category_id AND p.active = true
    WHERE c.name ILIKE $1 OR c.description ILIKE $1
    GROUP BY c.id, c.name, c.slug, c.description
    ORDER BY 
      CASE 
        WHEN c.name ILIKE $2 THEN 1
        WHEN c.description ILIKE $2 THEN 2
        ELSE 3
      END,
      c.name
    LIMIT 20
  `, [`%${q}%`, `${q}%`]);

  res.json({
    success: true,
    categories: result.rows.map(category => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      productCount: parseInt(category.product_count) || 0,
      subcategories: category.subcategories || []
    })),
    searchQuery: q
  });
}));

// @route   GET /api/categories/:slug
// @desc    Get single category by slug with products
// @access  Public
router.get('/:slug', asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const page = parseInt(req.query.page) || 1;
  const limit = Math.min(parseInt(req.query.limit) || 20, 50);
  const offset = (page - 1) * limit;

  // Get category details
  const categoryResult = await query(`
    SELECT 
      c.id, 
      c.name, 
      c.slug, 
      c.description,
      COUNT(DISTINCT p.id) as product_count,
      json_agg(
        DISTINCT json_build_object(
          'id', sc.id,
          'name', sc.name,
          'slug', sc.slug,
          'product_count', (
            SELECT COUNT(*) 
            FROM products p2 
            WHERE p2.subcategory_id = sc.id AND p2.active = true
          )
        )
      ) FILTER (WHERE sc.id IS NOT NULL) as subcategories
    FROM categories c
    LEFT JOIN subcategories sc ON c.id = sc.category_id
    LEFT JOIN products p ON c.id = p.category_id AND p.active = true
    WHERE c.slug = $1
    GROUP BY c.id, c.name, c.slug, c.description
  `, [slug]);

  if (categoryResult.rows.length === 0) {
    return res.status(404).json({
      success: false,
      error: 'Category not found',
      code: 'CATEGORY_NOT_FOUND'
    });
  }

  const category = categoryResult.rows[0];

  // Get products for this category with pagination
  const productsResult = await query(`
    SELECT 
      p.id, 
      p.name, 
      p.slug, 
      p.short_description, 
      p.base_price, 
      p.delivery_fee,
      p.unit, 
      p.stock_quantity, 
      p.availability_status, 
      p.main_image_url,
      sc.name as subcategory_name,
      sc.slug as subcategory_slug
    FROM products p
    LEFT JOIN subcategories sc ON p.subcategory_id = sc.id
    WHERE p.category_id = $1 AND p.active = true
    ORDER BY p.name ASC
    LIMIT $2 OFFSET $3
  `, [category.id, limit, offset]);

  // Count total products for pagination
  const countResult = await query(`
    SELECT COUNT(*) 
    FROM products p
    WHERE p.category_id = $1 AND p.active = true
  `, [category.id]);

  const totalProducts = parseInt(countResult.rows[0].count);
  const totalPages = Math.ceil(totalProducts / limit);

  res.json({
    success: true,
    category: {
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      productCount: parseInt(category.product_count) || 0,
      subcategories: category.subcategories || []
    },
    products: productsResult.rows,
    pagination: {
      page,
      limit,
      totalProducts,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1
    }
  });
}));

// @route   GET /api/categories/:categorySlug/subcategories/:subcategorySlug
// @desc    Get products by category and subcategory
// @access  Public
router.get('/:categorySlug/subcategories/:subcategorySlug', asyncHandler(async (req, res) => {
  const { categorySlug, subcategorySlug } = req.params;
  const page = parseInt(req.query.page) || 1;
  const limit = Math.min(parseInt(req.query.limit) || 20, 50);
  const offset = (page - 1) * limit;

  // Get subcategory details
  const subcategoryResult = await query(`
    SELECT 
      sc.id,
      sc.name,
      sc.slug,
      c.id as category_id,
      c.name as category_name,
      c.slug as category_slug,
      COUNT(DISTINCT p.id) as product_count
    FROM subcategories sc
    JOIN categories c ON sc.category_id = c.id
    LEFT JOIN products p ON sc.id = p.subcategory_id AND p.active = true
    WHERE c.slug = $1 AND sc.slug = $2
    GROUP BY sc.id, sc.name, sc.slug, c.id, c.name, c.slug
  `, [categorySlug, subcategorySlug]);

  if (subcategoryResult.rows.length === 0) {
    return res.status(404).json({
      success: false,
      error: 'Subcategory not found',
      code: 'SUBCATEGORY_NOT_FOUND'
    });
  }

  const subcategory = subcategoryResult.rows[0];

  // Get products for this subcategory
  const productsResult = await query(`
    SELECT 
      p.id, 
      p.name, 
      p.slug, 
      p.short_description, 
      p.base_price, 
      p.delivery_fee,
      p.unit, 
      p.stock_quantity, 
      p.availability_status, 
      p.main_image_url
    FROM products p
    WHERE p.subcategory_id = $1 AND p.active = true
    ORDER BY p.name ASC
    LIMIT $2 OFFSET $3
  `, [subcategory.id, limit, offset]);

  // Count total products for pagination
  const countResult = await query(`
    SELECT COUNT(*) 
    FROM products p
    WHERE p.subcategory_id = $1 AND p.active = true
  `, [subcategory.id]);

  const totalProducts = parseInt(countResult.rows[0].count);
  const totalPages = Math.ceil(totalProducts / limit);

  res.json({
    success: true,
    category: {
      id: subcategory.category_id,
      name: subcategory.category_name,
      slug: subcategory.category_slug
    },
    subcategory: {
      id: subcategory.id,
      name: subcategory.name,
      slug: subcategory.slug,
      productCount: parseInt(subcategory.product_count) || 0
    },
    products: productsResult.rows,
    pagination: {
      page,
      limit,
      totalProducts,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1
    }
  });
}));

module.exports = router;