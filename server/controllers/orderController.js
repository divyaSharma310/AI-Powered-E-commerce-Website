import ErrorHandler from "../middlewares/errorMiddleware.js";
import { catchAsyncErrors } from "../middlewares/catchAsyncError.js";
import database from "../database/db.js";
import { generatePaymentIntent } from "../utils/generatePaymentIntent.js";

export const placeNewOrder = catchAsyncErrors(async (req, res, next) => {
  const {
    full_name, state, city, country, address, pincode, phone, orderedItems
  } = req.body;

  // 1. Validation check
  if (!full_name || !state || !city || !country || !address || !pincode || !phone) {
    return next(new ErrorHandler("Please provide complete shipping details.", 400));
  }

  const items = Array.isArray(orderedItems) ? orderedItems : JSON.parse(orderedItems);

  // 2. Database se products ki sahi price lana
  const productIds = items.map((item) => item.product.id);
  const { rows: products } = await database.query(
    "SELECT id, price, stock, name FROM products WHERE id = ANY($1::uuid[])",
    [productIds]
  );

  let total_price = 0;
  const values = [];
  const placeholders = [];

  items.forEach((item, index) => {
    const product = products.find((p) => p.id === item.product.id);
    if (!product) return next(new ErrorHandler("Product not found", 404));

    // Calculation: (Price * Quantity) - Number conversion zaruri hai decimal ke liye
    const itemTotal = Number(product.price) * Number(item.quantity);
    total_price += itemTotal;

    values.push(
      null, // order_id placeholder (baad mein update hoga)
      product.id,
      item.quantity,
      product.price,
      item.product.images[0].url || "",
      product.name
    );

    const offset = index * 6;
    placeholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6})`);
  });

  // 3. TAX & SHIPPING CALCULATION (To get 18381)
  const tax_rate = 0.18; // 18% GST
  const shipping_fee = total_price >= 500 ? 0 : 50; 
  
  // Formula: Total = Base + (Base * 18%) + Shipping
  const final_total = total_price + (total_price * tax_rate) + shipping_fee;
  total_price = Math.round(final_total);

  // 4. INSERT Query (Fixing the RETURNING Syntax Error)
  // Note: Backticks (`) ki jagah standard quotes use kiye hain
  const orderResult = await database.query(
    "INSERT INTO orders (buyer_id, total_price, tax_price, shipping_price) VALUES ($1, $2, $3, $4) RETURNING id",
    [req.user.id, total_price, tax_rate, shipping_fee]
  );

  const orderId = orderResult.rows[0].id;

  // 5. Values array mein Order ID update karna
  for (let i = 0; i < values.length; i += 6) {
    values[i] = orderId;
  }

  // Order Items aur Shipping Info save karna
  await database.query(
    `INSERT INTO order_items (order_id, product_id, quantity, price, image, title) VALUES ${placeholders.join(", ")}`,
    values
  );

  await database.query(
    "INSERT INTO shipping_info (order_id, full_name, state, city, country, address, pincode, phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
    [orderId, full_name, state, city, country, address, pincode, phone]
  );

  const paymentResponse = await generatePaymentIntent(orderId, total_price);

  // 6. Success Response
  res.status(201).json({
    success: true,
    message: "Order placed successfully. Please proceed to payment.",
    paymentIntent: paymentResponse.clientSecret,
    total_price, // Postman mein ab 18381 dikhayega
    _id: orderId,
  });
});

export const fetchSingleOrder = catchAsyncErrors(async (req, res, next) => {
  const { orderId } = req.params;
  const result = await database.query(
    `
    SELECT 
 o.*, 
 COALESCE(
 json_agg(
json_build_object(
'order_item_id', oi.id,
'order_id', oi.order_id,
'product_id', oi.product_id,
'quantity', oi.quantity,
'price', oi.price
 )
 ) FILTER (WHERE oi.id IS NOT NULL), '[]'
 ) AS order_items,
 json_build_object(
 'full_name', s.full_name,
 'state', s.state,
 'city', s.city,
 'country', s.country,
 'address', s.address,
 'pincode', s.pincode,
 'phone', s.phone
 ) AS shipping_info
FROM orders o
LEFT JOIN order_items oi ON o.id = oi.order_id
LEFT JOIN shipping_info s ON o.id = s.order_id
WHERE o.id = $1 
GROUP BY o.id, s.id;
`,
    [orderId]
  );

  res.status(200).json({
    success: true,
    message: "Order fetched.",
    orders: result.rows[0],
  });
});

export const fetchMyOrders = catchAsyncErrors(async (req, res, next) => {
  const result = await database.query(
    `
        SELECT o.*, COALESCE(
 json_agg(
  json_build_object(
 'order_item_id', oi.id,
 'order_id', oi.order_id,
 'product_id', oi.product_id,
 'quantity', oi.quantity,
 'price', oi.price,
 'image', oi.image,
 'title', oi.title
  ) 
 ) FILTER (WHERE oi.id IS NOT NULL), '[]'
 ) AS order_items,
json_build_object(
 'full_name', s.full_name,
 'state', s.state,
 'city', s.city,
 'country', s.country,
 'address', s.address,
 'pincode', s.pincode,
 'phone', s.phone
 ) AS shipping_info 
 FROM orders o
 LEFT JOIN order_items oi ON o.id = oi.order_id
 LEFT JOIN shipping_info s ON o.id = s.order_id
WHERE o.buyer_id = $1 AND o.paid_at IS NOT NULL
GROUP BY o.id, s.id
        `,
    [req.user.id]
  );

  res.status(200).json({
    success: true,
    message: "All your orders are fetched.",
    myOrders: result.rows,
  });
});

export const fetchAllOrders = catchAsyncErrors(async (req, res, next) => {
  const result = await database.query(`
            SELECT o.*,
 COALESCE(json_agg(
 json_build_object(
 'order_item_id', oi.id,
 'order_id', oi.order_id,
 'product_id', oi.product_id,
 'quantity', oi.quantity,
 'price', oi.price,
 'image', oi.image,
 'title', oi.title
)
) FILTER (WHERE oi.id IS NOT NULL), '[]' ) AS order_items, json_build_object(
'full_name', s.full_name,
 'state', s.state,
 'city', s.city,
 'country', s.country,
 'address', s.address,
 'pincode', s.pincode,
 'phone', s.phone 
) AS shipping_info
FROM orders o
LEFT JOIN order_items oi ON o.id = oi.order_id
LEFT JOIN shipping_info s ON o.id = s.order_id
WHERE o.paid_at IS NOT NULL
GROUP BY o.id, s.id
        `);

  res.status(200).json({
    success: true,
    message: "All orders fetched.",
    orders: result.rows,
  });
});


export const updateOrderStatus = catchAsyncErrors(async (req, res, next) => {
  const { status } = req.body;
  if (!status) {
    return next(new ErrorHandler("Provide a valid status for order.", 400));
  }
  const { orderId } = req.params;
  const results = await database.query(
    `
    SELECT * FROM orders WHERE id = $1
    `,
    [orderId]
  );

  if (results.rows.length === 0) {
    return next(new ErrorHandler("Invalid order ID.", 404));
  }

  const updatedOrder = await database.query(
    `
    UPDATE orders SET order_status = $1 WHERE id = $2 RETURNING *
    `,
    [status, orderId]
  );

  res.status(200).json({
    success: true,
    message: "Order status updated.",
    updatedOrder: updatedOrder.rows[0],
  });
});


export const updateOrderToPaid = catchAsyncErrors(async (req, res, next) => {
    const { orderId, status } = req.body;

   
    const updatedOrder = await database.query(
        "UPDATE orders SET order_status = $1, paid_at = NOW() WHERE id = $2 RETURNING *",
        [status, orderId]
    );

    if (updatedOrder.rows.length === 0) {
        return next(new ErrorHandler("Order not found", 404));
    }

    
    await database.query(
      "UPDATE payments SET payment_status = 'Paid' WHERE order_id = $1",
      [orderId]
    );

    res.status(200).json({
        success: true,
        message: "Order and Payment both updated to Paid.",
        order: updatedOrder.rows[0],
    });
});

export const deleteOrder = catchAsyncErrors(async (req, res, next) => {
  const { orderId } = req.params;
  const results = await database.query(
    `
        DELETE FROM orders WHERE id = $1 RETURNING *
        `,
    [orderId]
  );
  if (results.rows.length === 0) {
    return next(new ErrorHandler("Invalid order ID.", 404));
  }

  res.status(200).json({
    success: true,
    message: "Order deleted.",
    order: results.rows[0],
  });
});


