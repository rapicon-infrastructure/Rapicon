import { createNativeStackNavigator } from "@react-navigation/native-stack";
import Account from "../Screens/Account";
import Profile from "../Screens/Profile";
import Order from "../Screens/Order";
import Support from "../Screens/Support";
import { brandHeader } from "./navigationOptions";

const Stack = createNativeStackNavigator();

const AccountStack = () => {

    return (
        <Stack.Navigator screenOptions={brandHeader}>
            <Stack.Screen name="account" component = { Account } options={{headerShown: false}}/>
            <Stack.Screen name="My Profile" component = { Profile } options={{headerShown: false}}/>
            <Stack.Screen name="My Order" component={ Order }/>
            <Stack.Screen name="Support" component={Support} options={{ headerTitle: 'Help and Support' }}/>
        </Stack.Navigator>
    );
};

export default AccountStack;