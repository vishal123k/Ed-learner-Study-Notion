import { toast } from "react-hot-toast";
import rzpLogo from "../../assets/Logo/rzp_logo.png";

import { resetCart } from "../../slices/cartSlice";
import { setPaymentLoading } from "../../slices/courseSlice";

import { apiConnector } from "../apiConnector";
import { studentEndpoints } from "../apis";

const {
  COURSE_PAYMENT_API,
  COURSE_VERIFY_API,
  SEND_PAYMENT_SUCCESS_EMAIL_API,
} = studentEndpoints;


// Load Razorpay Script
function loadScript(src) {
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = src;

    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
}


// ================= BUY COURSE =================
export async function BuyCourse(
  token,
  courses,
  user_details,
  navigate,
  dispatch
) {

  const toastId = toast.loading("Loading...");

  try {

    // Load Razorpay SDK
    const scriptLoaded = await loadScript(
      "https://checkout.razorpay.com/v1/checkout.js"
    );

    if (!scriptLoaded) {
      toast.error("Razorpay SDK failed to load");
      return;
    }

    // Create Order in Backend
    const orderResponse = await apiConnector(
      "POST",
      COURSE_PAYMENT_API,
      { courses },
      {
        Authorization: `Bearer ${token}`,
      }
    );

    console.log("ORDER RESPONSE:", orderResponse);

    if (!orderResponse.data.success) {
      throw new Error(orderResponse.data.message);
    }

    const orderData = orderResponse.data.data;

    // Razorpay Options
    const options = {
      key: process.env.REACT_APP_RAZORPAY_KEY_ID,
      currency: orderData.currency,
      amount: orderData.amount,
      order_id: orderData.id,

      name: "StudyNotion",
      description: "Thank you for purchasing the course",
      image: rzpLogo,

      prefill: {
        name: `${user_details.firstName} ${user_details.lastName}`,
        email: user_details.email,
      },

      handler: function (response) {

        sendPaymentSuccessEmail(
          response,
          orderData.amount,
          token
        );

        verifyPayment(
          { ...response, courses },
          token,
          navigate,
          dispatch
        );
      },
    };

    const paymentObject = new window.Razorpay(options);

    paymentObject.open();

    paymentObject.on("payment.failed", function (response) {
      console.log("PAYMENT FAILED:", response.error);
      toast.error("Payment Failed");
    });

  } catch (error) {

    console.log("PAYMENT ERROR:", error);

    toast.error("Could Not make Payment");

  }

  toast.dismiss(toastId);
}


// ================= VERIFY PAYMENT =================
async function verifyPayment(bodyData, token, navigate, dispatch) {

  const toastId = toast.loading("Verifying Payment...");
  dispatch(setPaymentLoading(true));

  try {

    const response = await apiConnector(
      "POST",
      COURSE_VERIFY_API,
      bodyData,
      {
        Authorization: `Bearer ${token}`,
      }
    );

    console.log("VERIFY PAYMENT RESPONSE:", response);

    if (!response.data.success) {
      throw new Error(response.data.message);
    }

    toast.success("Payment Successful 🎉");

    navigate("/dashboard/enrolled-courses");

    dispatch(resetCart());

  } catch (error) {

    console.log("VERIFY PAYMENT ERROR:", error);

    toast.error("Could Not Verify Payment");

  }

  toast.dismiss(toastId);
  dispatch(setPaymentLoading(false));
}


// ================= PAYMENT SUCCESS EMAIL =================
async function sendPaymentSuccessEmail(response, amount, token) {

  try {

    await apiConnector(
      "POST",
      SEND_PAYMENT_SUCCESS_EMAIL_API,
      {
        orderId: response.razorpay_order_id,
        paymentId: response.razorpay_payment_id,
        amount,
      },
      {
        Authorization: `Bearer ${token}`,
      }
    );

  } catch (error) {

    console.log("EMAIL ERROR:", error);

  }
}