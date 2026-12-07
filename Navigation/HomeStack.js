import { createNativeStackNavigator } from "@react-navigation/native-stack"
import Home from "../Screens/Home";
import AiPlanOrder from "../Screens/AiPlanOrder";
import { brandHeader } from "./navigationOptions";

const Stack = createNativeStackNavigator();
const HomeStack = () => {

    return (
        <Stack.Navigator screenOptions={brandHeader}>
            <Stack.Screen name="home" component={Home} options={{headerShown: false}}/>
            <Stack.Screen name = "AiPlanOrder" component={AiPlanOrder} options={{ title: 'Checkout'}} />
        </Stack.Navigator>
    );

};

export default HomeStack;