import { createSlice } from "@reduxjs/toolkit";

const cartSlice = createSlice({
  name: "cart",
  initialState: {
    cart: [],
  },
  reducers: {
    addToCart(state, action) {
      //console.log("Payload received:", action.payload);

      // Destructure karein, lekin fallback (backup) bhi rakhein
      // Agar payload mein product key hai toh wo le, nahi toh pura payload hi product hai
      const product = action.payload.product || action.payload;
      const quantity = action.payload.quantity || 1;

      // Strict Check: Agar product ya uski ID nahi hai toh return kar jayein
      if (!product || (!product.id && !product._id)) {
        console.error("Product ID missing in payload");
        return;
      }

      // ID check karein (kabhi kabhi mongoDB mein _id hota hai aur local mein id)
      const productId = product.id || product._id;

      const existingItem = state.cart.find(
        (item) => (item.product.id || item.product._id) === productId
      );

      if (existingItem) {
        existingItem.quantity += Number(quantity);
      } else {
        state.cart.push({ product, quantity: Number(quantity) });
      }
    },

    updateCartQuantity(state, action) {
      const { id, quantity } = action.payload;
      const item = state.cart.find((item) => item.product.id === id);
      if (item) {
        item.quantity = quantity;
      }
    },

    removeFromCart(state, action) {
      // action.payload mein hum ID bhej rahe hain
      state.cart = state.cart.filter(
        (item) => item.product.id !== action.payload
      );
    },

    clearCart(state) {
      state.cart = [];
    },
  },
});

export const { addToCart, removeFromCart, updateCartQuantity, clearCart } = cartSlice.actions;
export default cartSlice.reducer;