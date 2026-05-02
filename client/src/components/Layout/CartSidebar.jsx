import { X, Plus, Minus, Trash2, ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { removeFromCart, updateCartQuantity } from "../../store/slices/cartSlice";
import { toggleCart } from "../../store/slices/popupSlice";

const CartSidebar = () => {
  const dispatch = useDispatch();
  const { isCartOpen } = useSelector((state) => state.popup);
  
  // FIXED LINE: state.cart ke andar se cart array nikalna hai
  const cart = useSelector((state) => state.cart.cart);

  //console.log("Cart Data Check:", cart);

  const updateQuantity = (id, quantity) => {
    if (quantity <= 0) {
      dispatch(removeFromCart(id));
    } else {
      dispatch(updateCartQuantity({ id, quantity }));
    }
  };

  // TOTAL CALCULATION
  let total = 0;
  if (cart && Array.isArray(cart)) {
    total = cart.reduce((sum, item) => {
      const price = Number(item?.product?.price) || 0;
      const quantity = Number(item?.quantity) || 0;
      return sum + (price * quantity);
    }, 0);
  }

  if (!isCartOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" onClick={() => dispatch(toggleCart())} />
      <div className="fixed right-0 top-0 h-full w-96 z-50 glass-panel animate-slide-in-right overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-[hsla(var(--glass-border))]">
          <div className="flex items-center space-x-2">
            <ShoppingCart className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-semibold text-primary">Shopping Cart</h2>
          </div>
          <button onClick={() => dispatch(toggleCart())} className="p-2 rounded-lg glass-card hover:glow-on-hover animate-smooth">
            <X className="w-5 h-5 text-primary" />
          </button>
        </div>

        <div className="p-6">
          {/* FIXED CONDITION: cart array ko check kar rahe hain */}
          {!cart || cart.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">Your cart is empty.</p>
              <Link to="/products" onClick={() => dispatch(toggleCart())} className="inline-block mt-4 px-6 py-2 gradient-primary text-primary-foreground rounded-lg hover:glow-on-hover animate-smooth">
                Browse Products
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-4 mb-6">
                {cart.map((item) => {
                  const product = item?.product;
                  const quantity = item?.quantity;
                  const itemId = product?.id || product?._id;

                  return (
                    <div key={itemId || Math.random()} className="glass-card p-4">
                      <div className="flex items-start space-x-4">
                        <img
                          src={product?.images?.[0]?.url || "https://placehold.co/150"}
                          alt={product?.name}
                          className="w-16 h-16 object-cover rounded-lg"
                        />
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-foreground truncate">{product?.name}</h3>
                          <p className="text-primary font-semibold">
                            ${(Number(product?.price || 0) * (quantity || 1)).toFixed(2)}
                          </p>
                          <div className="flex items-center space-x-2 mt-2">
                            <button className="p-1 rounded glass-card" onClick={() => updateQuantity(itemId, quantity - 1)} disabled={quantity <= 1}>
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-8 text-center font-semibold">{quantity}</span>
                            <button className="p-1 rounded glass-card" onClick={() => updateQuantity(itemId, quantity + 1)}>
                              <Plus className="w-4 h-4" />
                            </button>
                            <button className="p-1 rounded glass-card ml-2 text-destructive" onClick={() => dispatch(removeFromCart(itemId))}>
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="border-t pt-4">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-lg font-semibold">Total:</span>
                  <span className="text-xl font-bold text-primary">${total.toFixed(2)}</span>
                </div>
                <Link to="/cart" onClick={() => dispatch(toggleCart())} className="w-full py-3 block text-center gradient-primary text-primary-foreground rounded-lg font-semibold">
                  View Cart & Checkout
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default CartSidebar;