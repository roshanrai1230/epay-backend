import express from 'express';
import Order from '../models/Order.js';

const router = express.Router();

const mockOrders = [
  {
    orderId: "EB-498213",
    customerName: "Amit Patel",
    address: "A-502, Green Park Housing Society",
    city: "Pune",
    state: "Maharashtra",
    pincode: "411001",
    phone: "9876543210",
    paymentMethod: "offline",
    items: [
      {
        productId: "1",
        title: "Samsung Galaxy S24 Ultra 512GB Titanium Black",
        price: 999.00,
        quantity: 1,
        imageUrl: "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=600&auto=format&fit=crop"
      }
    ],
    totalAmount: 1004.99,
    status: "Pending",
    createdAt: new Date().toISOString()
  }
];

// In-memory array for offline fallback operations
let localOrders = mockOrders.map((o, idx) => ({
  ...o,
  _id: idx.toString()
}));

// GET /api/orders - Get all orders
router.get('/', async (req, res) => {
  try {
    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      let orders = await Order.find({}).sort({ createdAt: -1 });
      if (orders.length === 0) {
        console.log('Orders database is empty. Seeding a mock order...');
        orders = await Order.insertMany(mockOrders);
      }
      return res.json(orders);
    } else {
      return res.json([...localOrders].reverse()); // Return newest first
    }
  } catch (error) {
    res.status(500).json({ message: 'Error fetching orders list', error: error.message });
  }
});

// POST /api/orders - Create a new order
router.post('/', async (req, res) => {
  try {
    const {
      orderId,
      customerName,
      address,
      city,
      state,
      pincode,
      phone,
      paymentMethod,
      items,
      totalAmount
    } = req.body;

    if (!orderId || !customerName || !address || !city || !state || !pincode || !phone || !paymentMethod || !items || !totalAmount) {
      return res.status(400).json({ message: 'Missing required order details' });
    }

    const orderData = {
      orderId,
      customerName,
      address,
      city,
      state,
      pincode,
      phone,
      paymentMethod,
      items,
      totalAmount: Number(totalAmount),
      status: 'Pending'
    };

    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      const newOrder = new Order(orderData);
      const saved = await newOrder.save();
      return res.status(201).json(saved);
    } else {
      // Offline fallback: Push to local memory array
      const localId = Date.now().toString();
      const offlineOrder = { 
        ...orderData, 
        _id: localId,
        createdAt: new Date().toISOString()
      };
      localOrders.push(offlineOrder);
      return res.status(201).json(offlineOrder);
    }
  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({ message: 'Error creating order entry', error: error.message });
  }
});

// PATCH /api/orders/:id/status - Update order status (Shipped, Delivered, etc.)
router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ message: 'Status field is required' });
    }

    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      const updated = await Order.findByIdAndUpdate(
        id, 
        { status }, 
        { new: true, runValidators: true }
      );
      if (updated) {
        return res.json(updated);
      }
      return res.status(404).json({ message: 'Order not found in database' });
    } else {
      // Offline memory update
      const order = localOrders.find(o => o._id === id);
      if (order) {
        order.status = status;
        return res.json(order);
      }
      return res.status(404).json({ message: 'Order not found in memory' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error updating order status', error: error.message });
  }
});

// DELETE /api/orders/:id - Cancel/Delete an order
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const dbConnected = req.app.get('dbConnected');

    if (dbConnected) {
      const deleted = await Order.findByIdAndDelete(id);
      if (deleted) {
        return res.json({ message: 'Order deleted successfully' });
      }
      return res.status(404).json({ message: 'Order not found' });
    } else {
      const index = localOrders.findIndex(o => o._id === id);
      if (index !== -1) {
        localOrders.splice(index, 1);
        return res.json({ message: 'Order deleted from local memory' });
      }
      return res.status(404).json({ message: 'Order not found in memory' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error deleting order', error: error.message });
  }
});

export default router;
export { mockOrders };
