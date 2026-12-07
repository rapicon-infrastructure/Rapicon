import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import Category from "../Screens/Category";
import Cart from "../Screens/Cart";
import Ionicons from 'react-native-vector-icons/Ionicons'
import HomeStack from "./HomeStack";
import AccountStack from "./AccountStack";
import { brandHeader } from "./navigationOptions";

const Tab= createBottomTabNavigator();

const icons = {
  Home: ['home', 'home-outline'],
  Category: ['grid', 'grid-outline'],
  Cart: ['cart', 'cart-outline'],
  Account: ['person', 'person-outline'],
};


const BottomTab=()=>{

    return (
        <Tab.Navigator backBehavior = "history" screenOptions={({ route }) => ({
            tabBarIcon: ({ focused, color, size }) => (
            <Ionicons name={icons[route.name][focused ? 0 : 1]} size={size} color={color} />
        ),

            tabBarActiveTintColor: "#1A3A5C",
            tabBarInactiveTintColor: "#B0B8C9",
        })}>
        <Tab.Screen name="Home" component={HomeStack} options={{headerShown: false}} />
        <Tab.Screen name="Category" component={Category} options={brandHeader}/>
        <Tab.Screen name="Cart" component={Cart} options={{headerShown: false}} />
        <Tab.Screen name="Account" component = {AccountStack} options={{headerShown: false}}/>
        </Tab.Navigator>
    );
};

export default BottomTab;