exports.DB_CONFIG = `-- Quick Market Database Schema
-- PostgreSQL Schema for the platform

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255), -- nullable for Google OAuth users
    google_id VARCHAR(255) UNIQUE, -- for Google OAuth
    phone VARCHAR(20),
    email_verified BOOLEAN DEFAULT FALSE,
    email_verification_token VARCHAR(255),
    location VARCHAR(50), -- 'yaba', 'lekki_1', 'lekki_2', 'ikeja', 'surulere'
    terms_accepted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Subscription packages table
CREATE TABLE IF NOT EXISTS packages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) NOT NULL, -- '2_slots', '4_slots', '6_slots', 'unlimited'
    slots INTEGER, -- null for unlimited
    max_quantity_per_item INTEGER, -- 4, 7, 10, null for unlimited
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Location-based pricing
CREATE TABLE IF NOT EXISTS package_pricing (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    package_id UUID REFERENCES packages(id) ON DELETE CASCADE,
    location VARCHAR(50) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User subscriptions
CREATE TABLE IF NOT EXISTS user_subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    package_id UUID REFERENCES packages(id),
    location VARCHAR(50) NOT NULL,
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'expired', 'cancelled'
    slots_used INTEGER DEFAULT 0,
    price_paid DECIMAL(10,2) NOT NULL,
    starts_at TIMESTAMP NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    payment_reference VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Product categories
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Product subcategories
CREATE TABLE IF NOT EXISTS subcategories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Products
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    category_id UUID REFERENCES categories(id),
    subcategory_id UUID REFERENCES subcategories(id),
    short_description VARCHAR(500),
    long_description TEXT,
    origin_source VARCHAR(255),
    base_price DECIMAL(10,2) NOT NULL,
    delivery_fee DECIMAL(10,2) DEFAULT 100.00, -- NGN 100 default, 150 for oil/palm oil
    unit VARCHAR(50) DEFAULT 'piece', -- 'kg', 'bag', 'piece', 'litre'
    stock_quantity INTEGER DEFAULT 0,
    availability_status VARCHAR(20) DEFAULT 'available', -- 'available', 'out_of_stock', 'seasonal'
    main_image_url VARCHAR(500),
    gallery_images TEXT[], -- array of image URLs
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Orders
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    subscription_id UUID REFERENCES user_subscriptions(id),
    total_amount DECIMAL(10,2) NOT NULL,
    delivery_fee DECIMAL(10,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'
    delivery_date DATE, -- Thursday, Friday, or Saturday
    delivery_address TEXT NOT NULL,
    delivery_notes TEXT,
    payment_status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'paid', 'failed', 'refunded'
    payment_reference VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Order items
CREATE TABLE IF NOT EXISTS order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id),
    quantity INTEGER NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Delivery points (pickup locations)
CREATE TABLE IF NOT EXISTS delivery_points (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    address TEXT NOT NULL,
    location VARCHAR(50) NOT NULL, -- 'yaba', 'lekki_1', etc.
    contact_phone VARCHAR(20),
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Email notifications log
CREATE TABLE IF NOT EXISTS email_notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    email_type VARCHAR(50) NOT NULL, -- 'verification', 'order_confirmation', 'delivery_reminder'
    subject VARCHAR(255) NOT NULL,
    status VARCHAR(20) DEFAULT 'sent', -- 'sent', 'failed', 'pending'
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id);
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_user_id ON user_subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);

-- Insert default packages
INSERT INTO packages (name, slots, max_quantity_per_item) VALUES
('2_slots', 2, 4),
('4_slots', 4, 7),
('6_slots', 6, 10),
('unlimited', NULL, NULL)
ON CONFLICT DO NOTHING;

-- Insert package pricing (FIXED VERSION)
INSERT INTO package_pricing (package_id, location, price) VALUES
-- 2 slots pricing
((SELECT id FROM packages WHERE name = '2_slots'), 'yaba', 6000.00),
((SELECT id FROM packages WHERE name = '2_slots'), 'lekki_1', 7500.00),
((SELECT id FROM packages WHERE name = '2_slots'), 'lekki_2', 8500.00),
((SELECT id FROM packages WHERE name = '2_slots'), 'ikeja', 5500.00),
((SELECT id FROM packages WHERE name = '2_slots'), 'surulere', 6000.00),

-- 4 slots pricing
((SELECT id FROM packages WHERE name = '4_slots'), 'yaba', 11000.00),
((SELECT id FROM packages WHERE name = '4_slots'), 'lekki_1', 14000.00),
((SELECT id FROM packages WHERE name = '4_slots'), 'lekki_2', 16000.00),
((SELECT id FROM packages WHERE name = '4_slots'), 'ikeja', 10000.00),
((SELECT id FROM packages WHERE name = '4_slots'), 'surulere', 11000.00),

-- 6 slots pricing
((SELECT id FROM packages WHERE name = '6_slots'), 'yaba', 17000.00),
((SELECT id FROM packages WHERE name = '6_slots'), 'lekki_1', 20500.00),
((SELECT id FROM packages WHERE name = '6_slots'), 'lekki_2', 20500.00),
((SELECT id FROM packages WHERE name = '6_slots'), 'ikeja', 14000.00),
((SELECT id FROM packages WHERE name = '6_slots'), 'surulere', 16000.00),

-- Unlimited pricing
((SELECT id FROM packages WHERE name = 'unlimited'), 'yaba', 19000.00),
((SELECT id FROM packages WHERE name = 'unlimited'), 'lekki_1', 25000.00),
((SELECT id FROM packages WHERE name = 'unlimited'), 'lekki_2', 30000.00),
((SELECT id FROM packages WHERE name = 'unlimited'), 'ikeja', 19000.00),
((SELECT id FROM packages WHERE name = 'unlimited'), 'surulere', 16000.00)
ON CONFLICT DO NOTHING;

-- Sample categories
INSERT INTO categories (name, slug, description) VALUES
('Grains', 'grains', 'Rice, beans, and other grain products'),
('Vegetables', 'vegetables', 'Fresh vegetables and produce'),
('Fruits', 'fruits', 'Fresh and seasonal fruits'),
('Proteins', 'proteins', 'Meat, fish, and protein sources'),
('Oils', 'oils', 'Cooking oils and palm oil'),
('Spices', 'spices', 'Seasonings and spice blends'),
('Tubers', 'tubers', 'Yam, potatoes, and root vegetables'),
('Pasta', 'pasta', 'Spaghetti and pasta products')
ON CONFLICT DO NOTHING;

-- Sample delivery points
INSERT INTO delivery_points (name, address, location, contact_phone) VALUES
('Yaba Tech Gate', 'Near Yaba College of Technology Main Gate, Yaba, Lagos', 'yaba', '+2348123456789'),
('Lekki Phase 1 Hub', 'Admiralty Way, Lekki Phase 1, Lagos', 'lekki_1', '+2348123456790'),
('Lekki Phase 2 Point', 'Lekki-Epe Expressway, Lekki Phase 2, Lagos', 'lekki_2', '+2348123456791'),
('Ikeja City Mall', 'Obafemi Awolowo Way, Ikeja, Lagos', 'ikeja', '+2348123456792'),
('Surulere Junction', 'Bode Thomas Street, Surulere, Lagos', 'surulere', '+2348123456793')
ON CONFLICT DO NOTHING;`
exports.PRODUCT_SCHEMA = `-- First, insert the categories from your mock data that match the schema
INSERT INTO categories (name, slug, description) VALUES
('Staple Food', 'staple-food', 'Basic food items like rice, beans, and grains'),
('Oil & Condiments', 'oil-condiments', 'Cooking oils and condiments'),
('Seasoning & Spices', 'seasoning-spices', 'Seasonings and spice blends'),
('Soup Ingredients', 'soup-ingredients', 'Ingredients for making soups');

-- Insert subcategories
INSERT INTO subcategories (category_id, name, slug) VALUES
((SELECT id FROM categories WHERE slug = 'staple-food'), 'Rice', 'rice'),
((SELECT id FROM categories WHERE slug = 'staple-food'), 'Beans', 'beans'),
((SELECT id FROM categories WHERE slug = 'staple-food'), 'Grains', 'grains'),
((SELECT id FROM categories WHERE slug = 'staple-food'), 'Tubers', 'tubers'),
((SELECT id FROM categories WHERE slug = 'oil-condiments'), 'Palm Oil', 'palm-oil'),
((SELECT id FROM categories WHERE slug = 'oil-condiments'), 'Vegetable Oil', 'vegetable-oil'),
((SELECT id FROM categories WHERE slug = 'seasoning-spices'), 'Seasoning Cubes', 'seasoning-cubes'),
((SELECT id FROM categories WHERE slug = 'seasoning-spices'), 'Spice Powders', 'spice-powders'),
((SELECT id FROM categories WHERE slug = 'soup-ingredients'), 'Vegetables', 'vegetables');

-- Now insert the mock products
INSERT INTO products (id, name, slug, category_id, subcategory_id, short_description, base_price, delivery_fee, unit, stock_quantity, availability_status, main_image_url) VALUES
-- Yaba Products
(uuid_generate_v4(), 'Premium White Rice', 'premium-white-rice-yaba', 
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'rice'),
 'High-quality white rice, perfect for daily meals', 1200, 100, 'kg', 150, 'available', '/white-rice-bag.jpg'),

(uuid_generate_v4(), 'Brown Beans', 'brown-beans-yaba',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'beans'),
 'Fresh brown beans, rich in protein', 800, 100, 'kg', 80, 'available', '/brown-beans-in-bowl.jpg'),

(uuid_generate_v4(), 'Yellow Garri', 'yellow-garri-yaba',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'grains'),
 'Premium yellow garri from Ogun State', 600, 100, 'kg', 200, 'available', '/yellow-garri-in-bowl.jpg'),

(uuid_generate_v4(), 'Palm Oil', 'palm-oil-yaba',
 (SELECT id FROM categories WHERE slug = 'oil-condiments'),
 (SELECT id FROM subcategories WHERE slug = 'palm-oil'),
 'Pure red palm oil, locally sourced', 2500, 150, 'litre', 45, 'available', '/palm-oil-bottle.jpg'),

(uuid_generate_v4(), 'Groundnut Oil', 'groundnut-oil-yaba',
 (SELECT id FROM categories WHERE slug = 'oil-condiments'),
 (SELECT id FROM subcategories WHERE slug = 'vegetable-oil'),
 'Pure groundnut oil, cold-pressed', 3200, 150, 'litre', 30, 'available', '/groundnut-oil-bottle.jpg'),

(uuid_generate_v4(), 'Maggi Cubes', 'maggi-cubes-yaba',
 (SELECT id FROM categories WHERE slug = 'seasoning-spices'),
 (SELECT id FROM subcategories WHERE slug = 'seasoning-cubes'),
 'Popular seasoning cubes for cooking', 1800, 100, 'piece', 100, 'available', '/maggi-seasoning-cubes.jpg'),

(uuid_generate_v4(), 'Curry Powder', 'curry-powder-yaba',
 (SELECT id FROM categories WHERE slug = 'seasoning-spices'),
 (SELECT id FROM subcategories WHERE slug = 'spice-powders'),
 'Aromatic curry powder blend', 2200, 100, 'kg', 60, 'available', '/curry-powder-spice.png'),

(uuid_generate_v4(), 'Fresh Tomatoes', 'fresh-tomatoes-yaba',
 (SELECT id FROM categories WHERE slug = 'soup-ingredients'),
 (SELECT id FROM subcategories WHERE slug = 'vegetables'),
 'Fresh red tomatoes for cooking', 400, 100, 'kg', 0, 'out_of_stock', '/fresh-tomatoes.png'),

(uuid_generate_v4(), 'Fresh Pepper', 'fresh-pepper-yaba',
 (SELECT id FROM categories WHERE slug = 'soup-ingredients'),
 (SELECT id FROM subcategories WHERE slug = 'vegetables'),
 'Hot fresh pepper for spicing', 800, 100, 'kg', 25, 'available', '/fresh-pepper.jpg'),

(uuid_generate_v4(), 'Onions', 'onions-yaba',
 (SELECT id FROM categories WHERE slug = 'soup-ingredients'),
 (SELECT id FROM subcategories WHERE slug = 'vegetables'),
 'Fresh onions for cooking', 350, 100, 'kg', 120, 'available', '/pile-of-onions.png'),

(uuid_generate_v4(), 'Yam Tubers', 'yam-tubers-yaba',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'tubers'),
 'Fresh yam tubers, seasonal availability', 500, 100, 'kg', 15, 'seasonal', '/yam-tubers.jpg'),

(uuid_generate_v4(), 'Plantain', 'plantain-yaba',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'tubers'),
 'Fresh plantain for cooking', 300, 100, 'kg', 80, 'available', '/plantain.jpg'),

-- Ikeja Products
(uuid_generate_v4(), 'Premium White Rice', 'premium-white-rice-ikeja',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'rice'),
 'High-quality white rice, perfect for daily meals', 1250, 100, 'kg', 120, 'available', '/white-rice-bag.jpg'),

(uuid_generate_v4(), 'Brown Beans', 'brown-beans-ikeja',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'beans'),
 'Fresh brown beans, rich in protein', 850, 100, 'kg', 60, 'available', '/brown-beans-in-bowl.jpg'),

(uuid_generate_v4(), 'Yellow Garri', 'yellow-garri-ikeja',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'grains'),
 'Premium yellow garri from Ogun State', 650, 100, 'kg', 180, 'available', '/yellow-garri-in-bowl.jpg'),

(uuid_generate_v4(), 'Palm Oil', 'palm-oil-ikeja',
 (SELECT id FROM categories WHERE slug = 'oil-condiments'),
 (SELECT id FROM subcategories WHERE slug = 'palm-oil'),
 'Pure red palm oil, locally sourced', 2600, 150, 'litre', 35, 'available', '/palm-oil-bottle.jpg'),

(uuid_generate_v4(), 'Groundnut Oil', 'groundnut-oil-ikeja',
 (SELECT id FROM categories WHERE slug = 'oil-condiments'),
 (SELECT id FROM subcategories WHERE slug = 'vegetable-oil'),
 'Pure groundnut oil, cold-pressed', 3300, 150, 'litre', 25, 'available', '/groundnut-oil-bottle.jpg'),

(uuid_generate_v4(), 'Maggi Cubes', 'maggi-cubes-ikeja',
 (SELECT id FROM categories WHERE slug = 'seasoning-spices'),
 (SELECT id FROM subcategories WHERE slug = 'seasoning-cubes'),
 'Popular seasoning cubes for cooking', 1850, 100, 'piece', 90, 'available', '/maggi-seasoning-cubes.jpg'),

-- Surulere Products
(uuid_generate_v4(), 'Premium White Rice', 'premium-white-rice-surulere',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'rice'),
 'High-quality white rice, perfect for daily meals', 1180, 100, 'kg', 140, 'available', '/white-rice-bag.jpg'),

(uuid_generate_v4(), 'Brown Beans', 'brown-beans-surulere',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'beans'),
 'Fresh brown beans, rich in protein', 780, 100, 'kg', 90, 'available', '/brown-beans-in-bowl.jpg'),

(uuid_generate_v4(), 'Yellow Garri', 'yellow-garri-surulere',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'grains'),
 'Premium yellow garri from Ogun State', 580, 100, 'kg', 220, 'available', '/yellow-garri-in-bowl.jpg'),

(uuid_generate_v4(), 'Palm Oil', 'palm-oil-surulere',
 (SELECT id FROM categories WHERE slug = 'oil-condiments'),
 (SELECT id FROM subcategories WHERE slug = 'palm-oil'),
 'Pure red palm oil, locally sourced', 2450, 150, 'litre', 50, 'available', '/palm-oil-bottle.jpg'),

-- Lekki Products
(uuid_generate_v4(), 'Premium White Rice', 'premium-white-rice-lekki',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'rice'),
 'High-quality white rice, perfect for daily meals', 1350, 100, 'kg', 100, 'available', '/white-rice-bag.jpg'),

(uuid_generate_v4(), 'Brown Beans', 'brown-beans-lekki',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'beans'),
 'Fresh brown beans, rich in protein', 900, 100, 'kg', 70, 'available', '/brown-beans-in-bowl.jpg'),

(uuid_generate_v4(), 'Yellow Garri', 'yellow-garri-lekki',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'grains'),
 'Premium yellow garri from Ogun State', 700, 100, 'kg', 160, 'available', '/yellow-garri-in-bowl.jpg'),

-- Ajah Products
(uuid_generate_v4(), 'Premium White Rice', 'premium-white-rice-ajah',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'rice'),
 'High-quality white rice, perfect for daily meals', 1300, 100, 'kg', 110, 'available', '/white-rice-bag.jpg'),

(uuid_generate_v4(), 'Brown Beans', 'brown-beans-ajah',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'beans'),
 'Fresh brown beans, rich in protein', 880, 100, 'kg', 65, 'available', '/brown-beans-in-bowl.jpg'),

(uuid_generate_v4(), 'Yellow Garri', 'yellow-garri-ajah',
 (SELECT id FROM categories WHERE slug = 'staple-food'),
 (SELECT id FROM subcategories WHERE slug = 'grains'),
 'Premium yellow garri from Ogun State', 680, 100, 'kg', 190, 'available', '/yellow-garri-in-bowl.jpg');`